// node build.js  - puts src/engine.js inside src/app.html so the result is one file you can double-click
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/src/' + f, 'utf8');
fs.writeFileSync(__dirname + '/fair-catan.html', r('app.html').replace('/*ENGINE*/', () => r('engine.js')));
