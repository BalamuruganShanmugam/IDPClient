// Bold IDP - Gulpfile
// Minimal gulpfile for CI/CD pipeline compliance
// bold-idp uses npm scripts (tsc -b && vite build) for compilation

var gulp = require("gulp");
var shelljs = require('shelljs');

// CI compile task - prints console logs for CI system detection
gulp.task('ci-compile', function (done) {
    console.log("Starting 'ci-compile'");
    shelljs.exec('npm run build', function (exitCode) {
        console.log("Finished 'ci-compile'");
        done(exitCode);
    });
});

// Default compile task - required by shared.compile() in Jenkinsfile
gulp.task('compile', function (done) {
    console.log('Running compile task...');
    shelljs.exec('npm run build', function (exitCode) {
        done(exitCode);
    });
});

// Alias for different naming conventions
gulp.task('default', gulp.series('ci-compile'));
