# micro:bit IoT Dashboard

A web dashboard for workshops. Students connect a micro:bit V2 to a web page over Bluetooth, watch its sensors live, and open their saved readings later as charts. Teachers see the whole class on one screen.

**Status:** Design phase. The repository holds the Bluetooth tests only. The dashboard itself is not built yet.

## What is here

| Folder | Purpose |
| --- | --- |
| `connection-test` | One micro:bit, one short message a second. Passed on 29 December 2026. |
| `class-test` | Many micro:bits in one room, sending the real dashboard messages twice a second. |

Each folder has `index.html` (the test page, with setup steps) and `microbit-program.ts` (the MakeCode program).

## Run the class test

You need micro:bit V2 boards, and Chrome or Edge on a Windows or Mac computer with Bluetooth. There is nothing to install.

1. Open `class-test/index.html` in Chrome or Edge.
2. Follow **Prepare the micro:bit** on the page. Build the program once, then put the same file on every board.
3. Open the page in a separate window for each micro:bit, and keep the windows visible.
4. Click **Connect micro:bit** in each window and choose a different board. The name scrolls across the board's LEDs. Touch the gold logo to see it again.
5. Wait 10 minutes, then click **Copy result** in each window.

A board passes when at least 98% of its readings arrive and it never restarts. Short breaks are allowed, because the board keeps up to 60 seconds of readings and sends them late.

The page and the program belong together. If the page says a board has an older program, download the program again from the page.

## Message format

```
123,T28,L120,S45,P-12,R5,B1
```

A counter, then temperature (°C), light (0 to 255), sound (0 to 255), tilt forward and back, tilt left and right (degrees), and buttons pressed since the last message (0 none, 1 A, 2 B, 3 both).
