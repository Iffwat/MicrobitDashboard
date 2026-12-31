# micro:bit IoT Dashboard

A web dashboard for workshops. Students connect a micro:bit V2 to a web page over Bluetooth, watch its sensors live, and open their saved readings later as charts. Teachers see the whole class on one screen.

**Status:** Development, step 4 of 4.

| Step | What | State |
| --- | --- | --- |
| 1 | Student page: Bluetooth connection and live readings | Built |
| 2 | Join page, and saving readings to the server | Built |
| 3 | History chart and CSV | Built |
| 4 | Teacher login, workshops, class screen and automatic deletion | Built, needs a check with real micro:bits |

## Run it on Windows

You need PHP 8.3 or newer, Composer and MySQL. Laragon 8 has all three. Click **Start All** in Laragon, then in its terminal:

```
cd C:\Users\USER\microbitDashboard
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate
php artisan admin:add
php artisan serve
```

If `migrate` asks to create the `microbit_dashboard` database, answer yes. `admin:add` makes the first admin account.

- Teachers and the admin: **http://localhost:8000/login**. Create a workshop to get a class code.
- Students: **http://localhost:8000** in Chrome or Edge.

Use that address, not a Laragon `.test` address. Browsers allow Bluetooth only on `https` or `localhost`. Each student needs their own browser or browser profile, because the browser remembers who joined.

After a `git pull`, run `composer install` and `php artisan migrate` again. They only add what is new.

## Automatic deletion

`php artisan workshops:delete-old` deletes workshops that ended more than 7 days ago. The server runs it every hour through Laravel's scheduler, which needs one cron line:

```
* * * * * cd /path/to/project && php artisan schedule:run
```

On your own computer, `php artisan schedule:work` does the same while it is open.

## Programs for the micro:bit

Students add the blocks from [Iffwat/iot-Dashboard](https://github.com/Iffwat/iot-Dashboard) to MakeCode. The student page shows the steps.

A ready-made program is optional: save a MakeCode download as `public/starter/microbit-starter.hex`, and the student page also shows a download button for it. `class-test/microbit-program.ts` still works with the dashboard.

## Where things are

| Path | What |
| --- | --- |
| `public/js/reading.js` | Message format, and when each reading was taken |
| `public/js/microbit-link.js` | Bluetooth connection, reconnecting, waiting readings |
| `public/js/recorder.js` | One reading for every 5 seconds, the waiting list, and sending it |
| `public/js/history.js`, `history-chart.js` | The history chart, drawn with Chart.js from `public/vendor` |
| `public/js/student.js` | The student page's cards and messages |
| `resources/views` | The join page and the student page |
| `app/Http/Controllers` | Joining, the student page, saving readings, and login |
| `app/Livewire` | The teacher and admin pages |
| `app/Policies` | Who may open a workshop |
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

## The 3D board

`public/js/board-3d.js` draws the board, and `public/js/tilt.js` works out how it is turned from the two tilt angles. `public/vendor/three` holds only the parts of three.js 0.188.0 that the board uses, packed with esbuild, so there is no build step here. A browser that cannot draw 3D shows a flat board.

## Pictures for the students' own sensors

`public/js/looks.js` guesses a picture from the name a student typed, in English and Malay. To add a sensor, add it to `LOOKS` and `NAMES` there, draw it in `public/js/look-scenes.js`, and add its key to `Student::LOOKS`. A test checks that the three lists match. Students can ask for a new sensor on their page, and the admin reads the requests under **Sensor requests**.
