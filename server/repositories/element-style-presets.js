function createElementStylePresetsRepository(deps) {
  const {
    ensureMysqlReady,
    withMysqlConnection,
    getMysqlRuntimeConfig,
    quoteMysqlIdentifier,
    normalizeElementStylePresetPayload,
    mapElementStylePresetRow,
    elementStylePresetsTable,
    elementStylePresetMaxEntries,
  } = deps;

  async function listElementStylePresets() {
    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      const [rows] = await connection.query(`
        SELECT id, group_id, name, styles_json, updated_at
        FROM ${quoteMysqlIdentifier(elementStylePresetsTable)}
        ORDER BY group_id ASC, updated_at DESC
        LIMIT ${elementStylePresetMaxEntries}
      `);
      return rows.map(mapElementStylePresetRow);
    });
  }

  async function upsertElementStylePreset(preset) {
    const normalized = normalizeElementStylePresetPayload(preset);

    if (!normalized) {
      throw new Error("Missing element style preset group or name.");
    }

    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      await connection.query(`
        INSERT INTO ${quoteMysqlIdentifier(elementStylePresetsTable)}
          (id, group_id, name, styles_json)
        VALUES (?, ?, ?, CAST(? AS JSON))
        ON DUPLICATE KEY UPDATE
          id = VALUES(id),
          name = VALUES(name),
          styles_json = VALUES(styles_json)
      `, [
        normalized.id,
        normalized.groupId,
        normalized.name,
        JSON.stringify(normalized.styles),
      ]);

      await connection.query(`
        DELETE FROM ${quoteMysqlIdentifier(elementStylePresetsTable)}
        WHERE id NOT IN (
          SELECT id FROM (
            SELECT id
            FROM ${quoteMysqlIdentifier(elementStylePresetsTable)}
            ORDER BY updated_at DESC
            LIMIT ${elementStylePresetMaxEntries}
          ) AS latest_presets
        )
      `);

      const [rows] = await connection.query(`
        SELECT id, group_id, name, styles_json, updated_at
        FROM ${quoteMysqlIdentifier(elementStylePresetsTable)}
        WHERE id = ?
        LIMIT 1
      `, [normalized.id]);

      return rows.length ? mapElementStylePresetRow(rows[0]) : {
        id: normalized.id,
        groupId: normalized.groupId,
        name: normalized.name,
        styles: normalized.styles,
        updatedAt: normalized.updatedAt.getTime(),
      };
    });
  }

  async function deleteElementStylePreset(presetId) {
    const normalizedId = String(presetId || "").trim();

    if (!normalizedId) {
      throw new Error("Missing element style preset id.");
    }

    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      await connection.query(`
        DELETE FROM ${quoteMysqlIdentifier(elementStylePresetsTable)}
        WHERE id = ?
      `, [normalizedId]);
    });
  }

  async function clearElementStylePresets() {
    await ensureMysqlReady();

    return withMysqlConnection(getMysqlRuntimeConfig(true), async (connection) => {
      await connection.query(`TRUNCATE TABLE ${quoteMysqlIdentifier(elementStylePresetsTable)}`);
    });
  }

  return {
    listElementStylePresets,
    upsertElementStylePreset,
    deleteElementStylePreset,
    clearElementStylePresets,
  };
}

module.exports = {
  createElementStylePresetsRepository,
};