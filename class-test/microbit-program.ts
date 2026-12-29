// micro:bit IoT Dashboard: starter program (micro:bit V2)
// Needs the "bluetooth" extension, and Project Settings > No Pairing Required.
// Sends one line twice a second while connected, for example:
// 123,T28,L120,S45,P-12,R5,B1

let connected = false
let count = 0
let pressed = 0   // buttons pressed since the last message: 1 = A, 2 = B, 3 = both

bluetooth.onBluetoothConnected(function () {
    connected = true
    basic.showIcon(IconNames.Yes)
})

bluetooth.onBluetoothDisconnected(function () {
    connected = false
    basic.showIcon(IconNames.No)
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

loops.everyInterval(500, function () {
    if (connected) {
        count += 1
        const buttons = pressed
        pressed = 0
        bluetooth.uartWriteLine("" + count
            + ",T" + input.temperature()
            + ",L" + input.lightLevel()
            + ",S" + input.soundLevel()
            + ",P" + input.rotation(Rotation.Pitch)
            + ",R" + input.rotation(Rotation.Roll)
            + ",B" + buttons)
    }
})
