const mysql = require("mysql2/promise");

function createMysqlBootstrap(deps) {
  const {
    mysqlHost,
    mysqlPort,
    mysqlUser,
    mysqlPassword,
    mysqlDatabase,
    mysqlCharset,
    mysqlConnectTimeoutMs,
    quoteMysqlIdentifier,
    layoutHistoryTable,
    elementStylePresetsTable,
  } = deps;

  let mysqlReadyPromise = null;

  async function withMysqlConnection(config, callback) {
    const connection = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      charset: config.charset,
      connectTimeout: config.connectTimeoutMs,
      timezone: "local",
    });

    try {
      return await callback(connection);
    } finally {
      await connection.end();
    }
  }

  function getMysqlRuntimeConfig(includeDatabase = true) {
    if (!mysqlUser) {
      throw new Error("Missing MYSQL_USER. Please configure MySQL credentials in .env.local.");
    }

    return {
      host: mysqlHost,
      port: mysqlPort,
      user: mysqlUser,
      password: mysqlPassword,
      database: includeDatabase ? mysqlDatabase : undefined,
      charset: mysqlCharset,
      connectTimeoutMs: mysqlConnectTimeoutMs,
    };
  }

  function ensureMysqlReady() {
    if (!mysqlReadyPromise) {
      mysqlReadyPromise = (async () => {
        await withMysqlConnection(getMysqlRuntimeConfig(false), async (connection) => {
          await connection.query(`
            CREATE DATABASE IF NOT EXISTS ${quoteMysqlIdentifier(mysqlDatabase)}
            CHARACTER SET ${mysqlCharset}
            COLLATE ${mysqlCharset}_unicode_ci
          `);
        });

        await withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
          await connection.query(`
            CREATE TABLE IF NOT EXISTS ${quoteMysqlIdentifier(layoutHistoryTable)} (
              id VARCHAR(64) NOT NULL,
              name VARCHAR(120) NOT NULL DEFAULT '',
              title VARCHAR(120) NOT NULL DEFAULT '',
              summary VARCHAR(500) NOT NULL DEFAULT '',
              markdown LONGTEXT NOT NULL,
              saved_at DATETIME(3) NOT NULL,
              source ENUM('auto','manual') NOT NULL DEFAULT 'auto',
              snapshot_json JSON NOT NULL,
              created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              KEY idx_layout_history_saved_at (saved_at DESC)
            ) ENGINE=InnoDB DEFAULT CHARSET=${mysqlCharset} COLLATE=${mysqlCharset}_unicode_ci
          `);

          await connection.query(`
            CREATE TABLE IF NOT EXISTS ${quoteMysqlIdentifier(elementStylePresetsTable)} (
              id VARCHAR(128) NOT NULL,
              group_id VARCHAR(64) NOT NULL,
              name VARCHAR(120) NOT NULL DEFAULT '',
              styles_json JSON NOT NULL,
              created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
              updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
              PRIMARY KEY (id),
              UNIQUE KEY uq_element_style_preset_group_name (group_id, name),
              KEY idx_element_style_preset_group_updated (group_id, updated_at DESC)
            ) ENGINE=InnoDB DEFAULT CHARSET=${mysqlCharset} COLLATE=${mysqlCharset}_unicode_ci
          `);
        });
      })().catch((error) => {
        mysqlReadyPromise = null;
        throw error;
      });
    }

    return mysqlReadyPromise;
  }

  return {
    withMysqlConnection,
    getMysqlRuntimeConfig,
    ensureMysqlReady,
  };
}

module.exports = {
  createMysqlBootstrap,
};