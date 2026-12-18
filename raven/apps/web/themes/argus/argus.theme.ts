// The argus theme. `astryx experimental theme editor` wrote this file once and never changes it again.
// The checked settings live in argus.settings.json and the generated argus.settings.ts;
// change them with `astryx experimental theme editor set argus ...`. Add your own changes below: they win over the settings.
import {defineTheme} from '@astryxdesign/core/theme';
import {argusSettings} from './argus.settings';

export const argusTheme = defineTheme({
  extends: argusSettings,
  name: 'argus',
});
