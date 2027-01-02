// node build.js  - puts the source files inside each page, so each one is a single file you can double-click
const fs = require('fs'), r = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
fs.writeFileSync(__dirname + '/fair-catan.html', r('src/app.html').replace('/*ENGINE*/', () => r('src/engine.js')));
fs.writeFileSync(__dirname + '/train-bot.html', r('src/train.html').replace('/*ENGINE*/', () => r('src/engine.js')).replace('/*NET*/', () => r('src/net.js')).replace('/*TRAINER*/', () => r('src/trainer.js')).replace('/*START*/', () => r('data/start-bot.json').trim()));
