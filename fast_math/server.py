"""Serve What I Learn and coordinate Fast Math Zing rooms in one process."""
import asyncio
from pathlib import Path
import os
import random
import secrets
import time

from aiohttp import web, WSMsgType

ROOT = Path(__file__).resolve().parent.parent
ADDITION = {1: (3, 1, 10), 2: (4, 1, 9), 3: (4, 0, 25), 4: (4, -10, 20)}
TABLES = {5: (1, 10), 6: (11, 25)}
LEVELS = ADDITION.keys() | TABLES.keys()
QUESTIONS = 7
COUNTDOWN = 2000
REMATCH_COUNTDOWN = 3000
DISPLAY, GAP, LEAD, LIMIT, REVIEW = 1700, 400, 800, 12000, 3000
rooms = {}


def now():
    return time.monotonic_ns() // 1_000_000


async def until(when):
    while (delay := when - now()) > 0:
        await asyncio.sleep(delay / 1000)


def question(level):
    if level in TABLES:
        low, high = TABLES[level]
        numbers = [random.randint(low, high), random.randint(1, 12)]
        total = numbers[0] * numbers[1]
        minimum, maximum = low, high * 12
    else:
        count, low, high = ADDITION[level]
        while True:
            numbers = [random.randint(low, high) for _ in range(count)]
            total = sum(numbers)
            if level != 4 or total > 0:
                break
        minimum, maximum = 1 if level == 4 else low * count, high * count
    nearby = [x for x in range(max(minimum, total - 6), min(maximum, total + 6) + 1) if x != total]
    choices = [total, *random.sample(nearby, 3)]
    random.shuffle(choices)
    return numbers, choices, total


class Room:
    def __init__(self, level):
        self.level = level
        self.players = {}
        self.task = None
        self.finished = False
        self.ready = None
        self.inviter = None
        self.index = 0
        self.answers = {}
        self.done = asyncio.Event()
        self.opens = self.deadline = 0
        while True:
            self.code = ''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(6))
            if self.code not in rooms:
                rooms[self.code] = self
                break

    async def broadcast(self, kind, **fields):
        data = dict(type=kind, **fields)
        await asyncio.gather(*(ws.send_json(data) for ws in self.players), return_exceptions=True)

    async def lobby(self):
        await self.broadcast('lobby', code=self.code, level=self.level,
                             names=[p['name'] for p in self.players.values()])

    def answer(self, ws, message):
        received = now()
        choice = message.get('choice')
        if (self.opens <= received < self.deadline and ws not in self.answers
                and message.get('index') == self.index and type(choice) is int and 0 <= choice < 4):
            self.answers[ws] = (choice, received - self.opens)
            if len(self.answers) == len(self.players):
                self.done.set()

    def standings(self):
        return sorted(self.players.values(), key=lambda p: (-p['score'], p['ms']))

    def start(self):
        rematch = self.finished
        self.finished = False
        self.ready = None
        self.inviter = None
        for player in self.players.values():
            player.update(score=0, ms=0)
        self.task = asyncio.create_task(self.play(rematch))

    async def rematch(self):
        if len(self.players) < 2:
            await self.broadcast('alone')
        elif self.ready is None:
            return
        elif self.ready == self.players.keys():
            self.start()
        else:
            names = [p['name'] for ws, p in self.players.items() if ws in self.ready]
            inviter = self.players[self.inviter]['name'] if self.inviter is not None else None
            await self.broadcast('rematch', inviter=inviter, ready=names, count=len(self.players))

    async def play(self, rematch=False):
        for index in range(1, QUESTIONS + 1):
            numbers, choices, total = question(self.level)
            multiply = self.level in TABLES
            self.index = index
            self.answers.clear()
            self.done.clear()
            opening_rematch = rematch and index == 1
            start = now() + (REMATCH_COUNTDOWN if opening_rematch else COUNTDOWN)
            self.opens = start if multiply else start + len(numbers) * (DISPLAY + GAP) - GAP
            self.deadline = start + LIMIT
            await self.broadcast('question', index=index, start=start, deadline=self.deadline,
                                 count=len(numbers), display=DISPLAY, gap=GAP,
                                 rematch=opening_rematch, multiply=multiply)
            if not multiply:
                for i, value in enumerate(numbers):
                    await until(start + i * (DISPLAY + GAP) - LEAD)
                    await self.broadcast('number', position=i, value=value)
            await until(self.opens - LEAD)
            await self.broadcast('choices', values=choices, factors=numbers if multiply else None)
            try:
                await asyncio.wait_for(self.done.wait(), max(0, self.deadline - now()) / 1000)
            except asyncio.TimeoutError:
                pass
            self.deadline = 0
            correct = choices.index(total)
            for ws, (choice, elapsed) in self.answers.items():
                if choice == correct:
                    self.players[ws]['score'] += 1
                    self.players[ws]['ms'] += elapsed
            standings = self.standings()
            await self.broadcast('review', total=total, correct=correct, standings=standings)
            await asyncio.sleep(REVIEW / 1000)
        self.finished = True
        await self.broadcast('finish', standings=standings)

    async def leave(self, ws):
        del self.players[ws]
        if not self.players:
            rooms.pop(self.code, None)
        if self.finished:
            if self.ready is not None:
                self.ready.discard(ws)
                if self.inviter is ws:
                    self.inviter = None
            await self.rematch()
            return
        if self.task:
            if not self.task.done():
                self.task.cancel()
                await self.broadcast('aborted', reason='A player left. Start a new round to play again.')
        elif self.players:
            await self.lobby()


async def socket(request):
    ws = web.WebSocketResponse(heartbeat=15, max_msg_size=2048)
    await ws.prepare(request)
    room = None
    try:
        async for msg in ws:
            if msg.type != WSMsgType.TEXT:
                break
            try:
                data = msg.json()
            except ValueError:
                break
            if not isinstance(data, dict):
                break
            kind = data.get('type')
            if kind == 'ping':
                await ws.send_json(dict(type='pong', time=now()))
            elif room is None and kind in ('create', 'join'):
                name = str(data.get('name', '')).strip()
                code = str(data.get('code', '')).upper()
                level = data.get('level')
                if not 1 <= len(name) <= 18:
                    error = 'Enter a name up to 18 characters long.'
                elif kind == 'create' and (type(level) is not int or level not in LEVELS):
                    error = 'Choose a level.'
                elif kind == 'join' and (code not in rooms or rooms[code].task):
                    error = 'Check the code. The room may have started or closed.'
                elif kind == 'join' and any(p['name'].casefold() == name.casefold()
                                            for p in rooms[code].players.values()):
                    error = 'That name is taken. Try another.'
                else:
                    room = Room(level) if kind == 'create' else rooms[code]
                    room.players[ws] = dict(name=name, score=0, ms=0)
                    await room.lobby()
                    continue
                await ws.send_json(dict(type='error', reason=error))
            elif room and kind == 'start' and not room.task and len(room.players) >= 2:
                if ws is next(iter(room.players)):
                    room.start()
            elif room and room.finished and kind == 'invite' and room.ready is None:
                room.inviter = ws
                room.ready = set()
                await room.rematch()
            elif room and room.finished and kind == 'ready' and room.ready is not None:
                room.ready.add(ws)
                await room.rematch()
            elif room and kind == 'answer':
                room.answer(ws, data)
    finally:
        if room:
            await room.leave(ws)
    return ws


async def page(request):
    path = (ROOT / request.match_info['path']).resolve()
    if path.is_dir():
        if not request.path.endswith('/'):
            raise web.HTTPFound(request.path + '/')
        path = (path / 'index.html').resolve()
    if (not path.is_relative_to(ROOT) or any(p.startswith('.') for p in path.relative_to(ROOT).parts)
            or path.suffix.lower() not in {'.html', '.css', '.js', '.jpg', '.png', '.avif', '.webp', '.jpeg', '.svg'}
            or not path.is_file()):
        raise web.HTTPNotFound()
    return web.FileResponse(path)


async def health(request):
    return web.json_response({"status": "ok"})


def app():
    site = web.Application()
    site.router.add_get('/zing', socket)
    site.router.add_get('/health', health)
    if os.getenv('ZING_API_ONLY') != '1':
        site.router.add_get('/{path:.*}', page)
    return site


if __name__ == '__main__':
    web.run_app(app(), host=os.getenv('HOST', '127.0.0.1'), port=int(os.getenv('PORT', '8080')))
