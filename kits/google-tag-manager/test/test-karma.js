var shell = require('shelljs');
var util = require('util');
var defaultArgs = '--single-run --browsers=ChromeHeadless';
var args = process.argv.slice(2).join(' ') || defaultArgs;

var testCommand = util.format('browserify test/test-index.js -o test/test-bundle.js && karma start %s test/karma.config.js', args);
console.log('Running command: \n' + testCommand);
var result = shell.exec(testCommand);
process.exitCode = result.code;
