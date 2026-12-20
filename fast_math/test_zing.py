import unittest
from unittest.mock import AsyncMock, patch

import server


class ZingTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.room = server.Room(1)
        self.addCleanup(server.rooms.clear)
        self.room.players = {name: dict(name=name, score=0, ms=0) for name in ('Ada', 'Ben')}

    def test_questions(self):
        for level, (count, low, high) in server.ADDITION.items():
            for _ in range(100):
                numbers, choices, total = server.question(level)
                self.assertEqual(total, sum(numbers))
                self.assertEqual(len(numbers), count)
                self.assertTrue(all(low <= n <= high for n in numbers))
                self.assertEqual(len(set(choices)), 4)
                self.assertIn(sum(numbers), choices)
                if level == 4:
                    self.assertGreater(sum(numbers), 0)

    def test_table_questions(self):
        for level, low, high in [(5, 1, 10), (6, 11, 25)]:
            for _ in range(100):
                (base, multiplier), choices, total = server.question(level)
                self.assertTrue(low <= base <= high)
                self.assertTrue(1 <= multiplier <= 12)
                self.assertEqual(total, base * multiplier)
                self.assertEqual(len(choices), 4)
                self.assertEqual(len(set(choices)), 4)
                self.assertIn(total, choices)

    @patch.multiple(server, COUNTDOWN=0, LEAD=0, LIMIT=100, REVIEW=0, QUESTIONS=1)
    async def test_table_round(self):
        room = self.room
        room.level = 6
        events = []

        async def broadcast(kind, **data):
            events.append(kind)
            if kind == 'question':
                self.assertTrue(data['multiply'])
                self.assertEqual(room.opens, data['start'])
            if kind == 'choices':
                base, multiplier = data['factors']
                correct = data['values'].index(base * multiplier)
                room.answer('Ada', dict(index=1, choice=correct))
                room.answer('Ben', dict(index=1, choice=(correct + 1) % 4))

        room.broadcast = broadcast
        await room.play()
        self.assertEqual(events, ['question', 'choices', 'review', 'finish'])
        self.assertEqual([p['score'] for p in room.standings()], [1, 0])

    @patch('server.now')
    def test_answer_window(self, clock):
        room = self.room
        room.index, room.opens, room.deadline = 2, 100, 200
        answer = dict(index=2, choice=1)
        clock.return_value = 99
        room.answer('Ada', answer)
        clock.return_value = 110
        room.answer('Ada', dict(index=1, choice=2))
        room.answer('Ada', dict(index=2, choice=-1))
        room.answer('Ada', answer)
        room.answer('Ada', dict(index=2, choice=3))
        clock.return_value = 200
        room.answer('Ben', answer)
        self.assertEqual(room.answers, {'Ada': (1, 10)})
        self.assertFalse(room.done.is_set())

    def test_ranking(self):
        ada, ben = self.room.players.values()
        ada.update(score=2, ms=1500)
        ben.update(score=1, ms=900)
        self.assertEqual(self.room.standings(), [ada, ben])
        ben.update(score=2)
        self.assertEqual(self.room.standings(), [ben, ada])

    @patch.multiple(server, COUNTDOWN=0, DISPLAY=0, GAP=0, LEAD=0, LIMIT=100, REVIEW=0)
    async def test_round(self):
        room = self.room
        events = []

        async def broadcast(kind, **data):
            events.append(kind)
            if kind == 'number':
                numbers.append(data['value'])
            if kind == 'choices':
                answer = dict(index=room.index, choice=data['values'].index(sum(numbers)))
                room.answer('Ada', answer)
                self.assertFalse(room.done.is_set())
                if room.index != 1:  # Ben times out once.
                    room.answer('Ben', answer)
                    self.assertTrue(room.done.is_set())
                numbers.clear()
            if kind == 'finish':
                self.assertEqual([p['score'] for p in data['standings']], [7, 6])

        numbers = []
        room.broadcast = broadcast
        await room.play()
        self.assertEqual(events, (['question'] + ['number'] * 3 + ['choices', 'review']) * 7 + ['finish'])
        self.assertTrue(room.finished)
        self.assertIs(server.rooms[room.code], room)
        await room.leave('Ben')
        self.assertEqual(events[-1], 'alone')
        await room.leave('Ada')
        self.assertNotIn(room.code, server.rooms)

    @patch.multiple(server, QUESTIONS=2, REMATCH_COUNTDOWN=0, COUNTDOWN=0, DISPLAY=0, GAP=0, LEAD=0, LIMIT=0, REVIEW=0)
    async def test_rematch(self):
        room = self.room
        room.finished = True
        room.broadcast = AsyncMock()
        room.players['Ada'].update(score=5, ms=3200)
        room.players['Cy'] = dict(name='Cy', score=3, ms=1200)
        room.inviter = 'Ben'
        room.ready = {'Ben'}
        await room.rematch()
        room.broadcast.assert_awaited_once_with('rematch', inviter='Ben', ready=['Ben'], count=3)
        self.assertIsNone(room.task)
        room.ready.add('Ada')
        await room.leave('Cy')
        await room.task
        questions = [call.kwargs for call in room.broadcast.await_args_list if call.args == ('question',)]
        self.assertEqual([q['rematch'] for q in questions], [True, False])
        self.assertIs(server.rooms[room.code], room)
        self.assertIsNone(room.ready)
        self.assertIsNone(room.inviter)
        self.assertTrue(room.finished)
        self.assertEqual(room.standings(), [dict(name=n, score=0, ms=0) for n in ('Ada', 'Ben')])
