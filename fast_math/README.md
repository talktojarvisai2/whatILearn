# Fast Math Zing

Run these commands from the project root with Python 3.11 or newer.

```sh
python3 -m venv fast_math/.venv
fast_math/.venv/bin/python -m pip install -r fast_math/requirements.txt
HOST=0.0.0.0 fast_math/.venv/bin/python fast_math/server.py
```

On a trusted Wi-Fi network, open `http://localhost:8080/fast_math/` on the host and `http://<host-LAN-IP>:8080/fast_math/` on the other devices. Leave out `HOST=0.0.0.0` to limit access to this computer. Set `PORT` to change the port. Stop with Ctrl+C.

1. Open Zing multiplayer, enter a nickname, choose a level and create a game.
2. Friends open Zing on the same server, enter different nicknames and join with the six-character code.
3. The host starts when everyone has joined. Keep the game in the foreground. Leaving during play ends the round for everyone.

Each of seven questions starts with a countdown. The 35 seconds include the number sequence. Pick one of four sums. Everyone sees the result once all players answer or time expires. Correct answers count first, then the lowest cumulative response time for correct answers. Equal scores and times share the win.

Browsers estimate server time using five round trips and schedule reveals against the same timestamps. The server sends each item 800 ms ahead, rejects early, repeated and late answers, and measures time from the scheduled choice reveal to server receipt. Network delays, background tabs and screen refresh rates can affect timing. These are casual games. A modified client can inspect upcoming items before display.

Solo play still works on static hosting. For remote multiplayer, run one server process behind HTTPS with WebSocket forwarding for `/zing`. Rooms live in memory and disappear on restart. A static file server alone cannot host rooms.

Run tests from this directory with `.venv/bin/python -m unittest -v`.
