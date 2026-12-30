# micro:bit IoT Dashboard

A web dashboard for workshops. Students connect a micro:bit V2 to a web page over Bluetooth, watch its sensors live, and open their saved readings later as charts. Teachers see the whole class on one screen.

**Status:** Development, step 3 of 4.

| Step | What | State |
| --- | --- | --- |
| 1 | Student page: Bluetooth connection and live readings | Built |
| 2 | Join page, and saving readings to the server | Built |
| 3 | History chart and CSV | Built, needs a check with a real micro:bit |
| 4 | Teacher login, workshops, class screen and automatic deletion | Next |

## Run it on Windows

You need PHP 8.3 or newer, Composer and MySQL. Laragon 8 has all three. Click **Start All** in Laragon, then in its terminal:

```
cd C:\Users\USER\microbitDashboard
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate
php artisan workshop:demo
php artisan serve
```

If `migrate` asks to create the `microbit_dashboard` database, answer yes. `workshop:demo` prints a class code. Open **http://localhost:8000** in Chrome or Edge and join with it.

Use that address, not a Laragon `.test` address. Browsers allow Bluetooth only on `https` or `localhost`. Each student needs their own browser or browser profile, because the browser remembers who joined.

After a `git pull`, run `php artisan migrate` again. It only adds what is new.

## Starter program

`class-test/microbit-program.ts` is the micro:bit program. Save the file MakeCode downloads as `public/starter/microbit-starter.hex`, and the student page shows a download button for it.

## Where things are

| Path | What |
| --- | --- |
| `public/js/reading.js` | Message format, and when each reading was taken |
| `public/js/microbit-link.js` | Bluetooth connection, reconnecting, waiting readings |
| `public/js/recorder.js` | One reading for every 5 seconds, the waiting list, and sending it |
| `public/js/history.js`, `history-chart.js` | The history chart, drawn with Chart.js from `public/vendor` |
| `public/js/student.js` | The student page's cards and messages |
| `resources/views` | The join page and the student page |
| `app/Http/Controllers` | Joining, the student page, and saving readings |
| `class-test` | Many boards in one room for 10 minutes. Open `index.html` in Chrome or Edge. |
| `connection-test` | The first, lighter Bluetooth test |

## Tests

```
php artisan test
node --test --test-force-exit tests/js/reading.test.js tests/js/recorder.test.js tests/js/history.test.js
```

## Message format

```
123,T28,L120,S45,P-12,R5,B1
```

A counter that goes up every half second, then temperature (°C), light (0 to 255), sound (0 to 255), tilt forward and back, tilt left and right (degrees), and buttons pressed since the last reading (0 none, 1 A, 2 B, 3 both). The board keeps up to 60 seconds of readings when the connection drops and sends them afterwards.
