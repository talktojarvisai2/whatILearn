# Fast Math Zing

Run these commands from the project root with Python 3.11 or newer.

```sh
python3 -m venv fast_math/.venv
fast_math/.venv/bin/python -m pip install -r fast_math/requirements.txt
HOST=0.0.0.0 fast_math/.venv/bin/python fast_math/server.py
```

On a trusted Wi-Fi network, open `http://localhost:8080/fast_math/` on the host and `http://<host-LAN-IP>:8080/fast_math/` on the other devices. Leave out `HOST=0.0.0.0` to limit access to this computer. Set `PORT` to change the port. Stop with Ctrl+C.

1. Open Zing multiplayer, enter a nickname, choose a level and create a game.
2. Use **Copy link** or **Share invite** where supported, or let friends scan the QR code. Opening the link automatically joins the lobby with a generated guest name. To choose a nickname, open Zing without the invite and enter the six-character code manually.
3. The host starts when everyone has joined. Keep the game in the foreground. Leaving during play ends the round for everyone.
4. After the match, anyone can choose **Lets do this again**. Everyone, including the requester, chooses **Lets go** to accept or **See you later** to leave. Once everyone remaining accepts (at least two players), a fresh match starts at the same level with the same room code.

Invites work while the room is waiting for players. The QR code is generated locally using the bundled qrcode-generator library. For local play across devices, the host must open the game using the LAN address because a link containing localhost only works on the same device.

Each of seven questions starts with a countdown. The 12 seconds include the number sequence. Pick one of four answers. Everyone sees the result once all players answer or time expires. Correct answers count first, then the lowest cumulative response time for correct answers. Equal scores and times share the win.

Browsers estimate server time using five round trips and schedule reveals against the same timestamps. The server sends each item 800 ms ahead, rejects early, repeated and late answers, and measures time from the scheduled choice reveal to server receipt. Network delays, background tabs and screen refresh rates can affect timing. These are casual games. A modified client can inspect upcoming items before display.

Solo play still works on static hosting. For remote multiplayer, run one server process behind HTTPS with WebSocket forwarding for `/zing`. Rooms live in memory and disappear on restart. A static file server alone cannot host rooms.

Run tests from this directory with `.venv/bin/python -m unittest -v`.

## GitHub Pages with Render

GitHub Pages serves the frontend. The Python server needs a separate host that supports secure WebSockets.

1. Push the project including the root `render.yaml` to GitHub. In the [Render dashboard](https://dashboard.render.com/), choose **New → Blueprint**, connect the repository and deploy the free web service. The blueprint exposes only the multiplayer and health endpoints.
2. Copy the actual service URL from Render. Visit its `/health` path and check for `{"status": "ok"}`.
3. In `fast_math/zing.html`, set the existing meta tag using your actual hostname, for example `<meta name="zing-server" content="wss://YOUR-SERVICE.onrender.com/zing">`. This is a public address. Keep credentials out of it.
4. Push the change to the Pages publishing branch. Open Zing on GitHub Pages in two tabs, create a room and join from the second tab.

A free service can take about a minute to wake up after inactivity. Retry if the first connection fails. Keep one instance running because rooms are in memory. An empty meta tag uses the local server when developing outside GitHub Pages.

## Preview Zing screens

Open `fast_math/zing-preview.html` in a browser, or add `?preview=Setup` to the Zing URL. Choose a screen from the Preview menu. The game is paused with sample data and the controls are inactive. Save edits and refresh to see the same screen again. Select Exit to return to normal play.
