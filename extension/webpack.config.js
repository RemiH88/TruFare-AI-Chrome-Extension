const path = require('path');
const webpack = require('webpack');

// Load environment variables from .env file
require('dotenv').config();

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
  resolve: {
    modules: [
      path.resolve(__dirname, 'scripts'),
      path.resolve(__dirname, 'scripts/strategies'),
      path.resolve(__dirname, 'scripts/models'),
      path.resolve(__dirname, 'scripts/shared'),
      'node_modules'
    ],
    extensions: ['.js', '.json']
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
  plugins: [
    new webpack.DefinePlugin({
      'process.env.SUPABASE_URL': JSON.stringify(process.env.SUPABASE_URL),
      'process.env.SUPABASE_ANON_KEY': JSON.stringify(process.env.SUPABASE_ANON_KEY),
      'process.env.BACKEND_URL': JSON.stringify(process.env.BACKEND_URL || 'http://localhost:3000')
    })
  ],
  devtool: 'cheap-module-source-map' // For easier debugging
}; 