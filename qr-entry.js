const QRCode = require('qrcode-terminal/vendor/QRCode')
const correction = require('qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel')
window.challengeQR = function (url) {
  const code = new QRCode(-1, correction.M)
  code.addData(url)
  code.make()
  return code.modules
}
