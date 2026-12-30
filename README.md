# micro:bit IoT Dashboard

A web dashboard for workshops. Students connect a micro:bit V2 to a web page over Bluetooth, watch its sensors live, and open their saved readings later as charts. Teachers see the whole class on one screen.

**Status:** Development, step 1 of 4.

| Step | What | State |
| --- | --- | --- |
| 1 | Student page: Bluetooth connection and live readings | Built, needs a check with a real micro:bit |
| 2 | Save readings to the server | Next |
| 3 | History charts and CSV | |
| 4 | Workshops, join page and teacher class screen | |

## Run it on Windows

You need PHP 8.3 or newer and Composer. Laragon 8 has both. In the Laragon terminal:

```
cd C:\Users\USER\microbitDashboard
composer install
copy .env.example .env
php artisan key:generate
php artisan serve
```

Open **http://localhost:8000** in Chrome or Edge.

Use that address, not a Laragon `.test` address. Browsers allow Bluetooth only on `https` or `localhost`. Step 1 does not use the database.

## Starter program

`class-test/microbit-program.ts` is the micro:bit program. Save the file MakeCode downloads as `public/starter/microbit-starter.hex`, and the student page shows a download button for it.

## Where things are

| Path | What |
| --- | --- |
| `public/js/reading.js` | Message format, and when each reading was taken |
| `public/js/microbit-link.js` | Bluetooth connection, reconnecting, waiting readings |
| `public/js/student.js` | The student page's cards and messages |
| `resources/views/student.blade.php` | The student page |
| `class-test` | Many boards in one room for 10 minutes. Open `index.html` in Chrome or Edge. |
| `connection-test` | The first, lighter Bluetooth test |

## Tests

```
php artisan test
node --test tests/js/reading.test.js
```

## Message format

```
123,T28,L120,S45,P-12,R5,B1
```

A counter that goes up every half second, then temperature (°C), light (0 to 255), sound (0 to 255), tilt forward and back, tilt left and right (degrees), and buttons pressed since the last reading (0 none, 1 A, 2 B, 3 both). The board keeps up to 60 seconds of readings when the connection drops and sends them afterwards.
