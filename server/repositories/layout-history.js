function createLayoutHistoryRepository(deps) {
  const {
    ensureMysqlReady,
    withMysqlConnection,
    getMysqlRuntimeConfig,
    quoteMysqlIdentifier,
    normalizeLayoutHistoryEntryPayload,
    normalizeLayoutHistorySnapshot,
    mapLayoutHistoryRow,
    layoutHistoryTable,
    layoutHistoryMaxEntries,
  } = deps;

  async function listLayoutHistoryEntries() {
    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      const [rows] = await connection.query(`
        SELECT id, name, title, summary, markdown, saved_at, source, snapshot_json
        FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
        ORDER BY saved_at DESC, updated_at DESC
        LIMIT ${layoutHistoryMaxEntries}
      `);
      return rows.map(mapLayoutHistoryRow);
    });
  }

  async function upsertLayoutHistoryEntry(entry) {
    const normalized = normalizeLayoutHistoryEntryPayload(entry);

    if (!normalized) {
      throw new Error("Missing layout history markdown.");
    }

    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      const [existingRows] = await connection.query(`
        SELECT id
        FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
        WHERE markdown = ?
          AND source = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.mode')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.layoutPreset')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.theme')) = ?
          AND JSON_UNQUOTE(JSON_EXTRACT(snapshot_json, '$.questionAnswerLayout')) = ?
        ORDER BY saved_at DESC, updated_at DESC
        LIMIT 1
      `, [
        normalized.markdown,
        normalized.source,
        String(normalized.snapshot.mode || ""),
        String(normalized.snapshot.layoutPreset || ""),
        String(normalized.snapshot.theme || ""),
        String(normalized.snapshot.questionAnswerLayout || ""),
      ]);

      if (existingRows.length) {
        normalized.id = String(existingRows[0].id || normalized.id);
      }

      await connection.query(`
        INSERT INTO ${quoteMysqlIdentifier(layoutHistoryTable)}
          (id, name, title, summary, markdown, saved_at, source, snapshot_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS JSON))
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          title = VALUES(title),
          summary = VALUES(summary),
          markdown = VALUES(markdown),
          saved_at = VALUES(saved_at),
          source = VALUES(source),
          snapshot_json = VALUES(snapshot_json)
      `, [
        normalized.id,
        normalized.name,
        normalized.title,
        normalized.summary,
        normalized.markdown,
        normalized.savedAt,
        normalized.source,
        JSON.stringify(normalized.snapshot),
      ]);

      await connection.query(`
        DELETE FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
        WHERE id NOT IN (
          SELECT id FROM (
            SELECT id
            FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
            ORDER BY saved_at DESC, updated_at DESC
            LIMIT ${layoutHistoryMaxEntries}
          ) AS latest_entries
        )
      `);

      const [rows] = await connection.query(`
        SELECT id, name, title, summary, markdown, saved_at, source, snapshot_json
        FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
        WHERE id = ?
        LIMIT 1
      `, [normalized.id]);

      return rows.length ? mapLayoutHistoryRow(rows[0]) : mapLayoutHistoryRow(normalized);
    });
  }

  async function deleteLayoutHistoryEntry(entryId) {
    const normalizedId = String(entryId || "").trim();

    if (!normalizedId) {
      throw new Error("Missing layout history id.");
    }

    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      await connection.query(`
        DELETE FROM ${quoteMysqlIdentifier(layoutHistoryTable)}
        WHERE id = ?
      `, [normalizedId]);
    });
  }

  async function clearLayoutHistoryEntries() {
    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      await connection.query(`TRUNCATE TABLE ${quoteMysqlIdentifier(layoutHistoryTable)}`);
    });
  }

  return {
    listLayoutHistoryEntries,
    upsertLayoutHistoryEntry,
    deleteLayoutHistoryEntry,
    clearLayoutHistoryEntries,
  };
}

module.exports = {
  createLayoutHistoryRepository,
};