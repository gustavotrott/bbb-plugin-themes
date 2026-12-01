/* eslint-disable @typescript-eslint/no-var-requires */
// Builds every theme in themes/ twice, each with <Library>.js + manifest.json:
//   dist/<theme>/        from themes/<theme>/, for BigBlueButton 4.0.5 or later
//   dist/<theme>/4.0.0/  from 4.0.0/themes/<theme>/, for 4.0.0 to 4.0.4
// Build only some of them with: npx webpack --mode production --env themes=cozy,kids
// npm run build-bundle empties dist/ first (output.clean would remove 4.0.0/).
const CopyWebpackPlugin = require('copy-webpack-plugin');
const fs = require('fs');
const path = require('path');

const all = fs.readdirSync(path.resolve(__dirname, 'themes'))
  .filter((t) => fs.existsSync(path.resolve(__dirname, 'themes', t, 'manifest.json')));

module.exports = (env = {}) => {
  const themes = env.themes ? env.themes.split(',') : all;
  return themes.flatMap((theme) => {
    const dir = path.resolve(__dirname, 'themes', theme);
    const { name } = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    return [['', dir], ['4.0.0', path.resolve(__dirname, '4.0.0', 'themes', theme)]].map(([version, src]) => ({
      name: version ? `${theme}-${version}` : theme,
      entry: path.join(src, 'index.tsx'),
      output: {
        path: path.resolve(__dirname, 'dist', theme, version),
        filename: `${name}.js`,
        library: name,
        libraryTarget: 'umd',
        publicPath: '/',
        globalObject: 'this',
      },
      module: {
        rules: [
          { test: /\.css$/, use: ['style-loader', 'css-loader'] },
          // Icons and backgrounds go inline as data URIs, so each theme is a single JS file
          { test: /\.svg$/, type: 'asset/inline' },
          { test: /\.tsx?$/, use: 'ts-loader', exclude: /node_modules/ },
        ],
      },
      resolve: { extensions: ['.js', '.jsx', '.tsx', '.ts'] },
      plugins: [
        new CopyWebpackPlugin({ patterns: [{ from: path.join(dir, 'manifest.json'), to: './' }] }),
      ],
      performance: { hints: false },
    }));
  });
};
