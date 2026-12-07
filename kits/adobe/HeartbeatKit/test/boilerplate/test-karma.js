var shell = require('shelljs');
var util = require('util');
var defaultArgs = '--single-run --browsers=ChromeHeadless,FirefoxHeadless';
var args = process.argv.slice(2).join(' ') || defaultArgs;

var testCommand = util.format('browserify HeartbeatKit/test/boilerplate/test-index.js -o HeartbeatKit/test/test-bundle.js && karma start %s HeartbeatKit/test/boilerplate/karma.config.js', args);
console.log('Running command: \n' + testCommand);
var result = shell.exec(testCommand);
process.exitCode = result.code;
