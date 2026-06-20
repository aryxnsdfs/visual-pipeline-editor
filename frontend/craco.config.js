// craco.config.js
module.exports = {
  devServer: (devServerConfig) => {
    if (Array.isArray(devServerConfig.allowedHosts)) {
      const allowedHosts = devServerConfig.allowedHosts.filter(Boolean);
      devServerConfig.allowedHosts =
        allowedHosts.length > 0 ? allowedHosts : 'auto';
    }

    return devServerConfig;
  },
  style: {
    postcss: {
      plugins: [
        require('tailwindcss'),
        require('autoprefixer'),
      ],
    },
  },
};
