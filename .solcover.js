module.exports = {
    configureYulOptimizer: true,
    skipFiles: [],
    istanbulReporter: ['html', 'lcov', 'text', 'json', 'clover', 'cobertura', 'json-summary', 'lcovonly'],
    solcOptimizerDetails: {
        yul: true,
    },
    mocha: {
        enableTimeouts: false,
    }
};