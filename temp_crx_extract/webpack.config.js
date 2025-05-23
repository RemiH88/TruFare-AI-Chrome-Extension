const path = require('path');

module.exports = {
  mode: 'development', // or 'production'
  entry: {
    background: './scripts/background.js',
    contentScript: './scripts/contentScript.js',
    dashboard: './dashboard/dashboard.js',
    chatInterface: './components/chatInterface.js'
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js'
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader', // We'll add babel later if needed for modern JS syntax
          options: {
            presets: ['@babel/preset-env']
          }
        }
      }
    ]
  },
  devtool: 'cheap-module-source-map' // For easier debugging
}; 