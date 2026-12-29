// micro:bit connection test
// Needs the "bluetooth" extension, and Project Settings > No Pairing Required.
// Sends one line every second while connected: count,temperature

let connected = false
let count = 0

bluetooth.onBluetoothConnected(function () {
    connected = true
    basic.showIcon(IconNames.Yes)
})

bluetooth.onBluetoothDisconnected(function () {
    connected = false
    basic.showIcon(IconNames.No)
})

// Press A to see this board's name again
input.onButtonPressed(Button.A, function () {
    basic.showString(control.deviceName())
})

bluetooth.startUartService()
basic.showString(control.deviceName())

loops.everyInterval(1000, function () {
    if (connected) {
        count += 1
        bluetooth.uartWriteLine("" + count + "," + input.temperature())
    }
})
