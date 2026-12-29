// micro:bit IoT Dashboard: starter program, version 2 (micro:bit V2)
// Needs the "bluetooth" extension, and Project Settings > No Pairing Required.
// Reads the sensors twice a second and makes one line, for example:
// 123,T28,L120,S45,P-12,R5,B1
// Lines wait in a list until the computer has them, so a short stall loses nothing.

const STEP = 500          // milliseconds between readings
const KEEP = 120          // lines to keep while waiting: 120 x 0.5 s = 60 seconds

let connected = false
let ready = false         // true once the page has said it is listening
let session = 0
let count = 0
let lastReading = control.millis()
let pressed = 0           // buttons pressed since the last reading: 1 = A, 2 = B, 3 = both
let waiting: string[] = []

bluetooth.onBluetoothConnected(function () {
    connected = true
    ready = false
    session += 1
    basic.showIcon(IconNames.Yes)
})

bluetooth.onBluetoothDisconnected(function () {
    connected = false
    ready = false
    basic.showIcon(IconNames.No)
})

// The page says "new" to start fresh, or "go" to continue after a lost connection
bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    const word = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    if (word == "new") {
        waiting = ["v2"]      // first tell the page which program this is
    }
    ready = true
})

input.onButtonPressed(Button.A, function () {
    pressed = pressed | 1
})

input.onButtonPressed(Button.B, function () {
    pressed = pressed | 2
})

input.onButtonPressed(Button.AB, function () {
    pressed = 3
})

// Touch the gold logo to see this board's name again
input.onLogoEvent(TouchButtonEvent.Pressed, function () {
    basic.showString(control.deviceName())
})

bluetooth.startUartService()
basic.showString(control.deviceName())
lastReading = control.millis()

// Read the sensors. The count follows the clock, so a missing number means the board itself stopped.
loops.everyInterval(STEP, function () {
    const now = control.millis()
    count += Math.max(1, Math.round((now - lastReading) / STEP))
    lastReading = now
    const buttons = pressed
    pressed = 0
    waiting.push("" + count
        + ",T" + input.temperature()
        + ",L" + input.lightLevel()
        + ",S" + input.soundLevel()
        + ",P" + input.rotation(Rotation.Pitch)
        + ",R" + input.rotation(Rotation.Roll)
        + ",B" + buttons)
    if (waiting.length > KEEP) {
        waiting.shift()
    }
})

// Send the oldest line. Remove it only if the connection lasted until it was sent.
basic.forever(function () {
    if (connected && ready && waiting.length > 0) {
        const current = session
        const line = waiting[0]
        bluetooth.uartWriteLine(line)
        if (connected && session == current && waiting[0] == line) {
            waiting.shift()
        }
    } else {
        basic.pause(20)
    }
})
