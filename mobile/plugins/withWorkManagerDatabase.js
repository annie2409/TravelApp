const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');

// Room 2.5 instantiates the generated database by reflection during Android startup.
// Its consumer rules keep the class name but R8 can still remove the constructor.
const rule = '-keep class androidx.work.impl.WorkDatabase_Impl { public <init>(); }';

module.exports = function withWorkManagerDatabase(config) {
  return withDangerousMod(config, ['android', async (mod) => {
    const file = path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
    const rules = await fs.readFile(file, 'utf8');
    if (!rules.includes(rule)) await fs.appendFile(file, '\n' + rule + '\n');
    return mod;
  }]);
};
