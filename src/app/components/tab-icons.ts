// Outline / solid icon pairs for the section tab strips. The tab shows the
// outline icon at rest and swaps to the solid one on hover and when selected.
import type React from 'react';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import Settings from '@mui/icons-material/Settings';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CalendarMonth from '@mui/icons-material/CalendarMonth';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import Article from '@mui/icons-material/Article';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import Palette from '@mui/icons-material/Palette';
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined';
import TouchApp from '@mui/icons-material/TouchApp';
import DisplaySettingsOutlined from '@mui/icons-material/DisplaySettingsOutlined';
import DisplaySettings from '@mui/icons-material/DisplaySettings';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import PeopleAlt from '@mui/icons-material/PeopleAlt';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import Badge from '@mui/icons-material/Badge';
import PhoneIphoneOutlined from '@mui/icons-material/PhoneIphoneOutlined';
import PhoneIphone from '@mui/icons-material/PhoneIphone';
import BrushOutlined from '@mui/icons-material/BrushOutlined';
import Brush from '@mui/icons-material/Brush';
import CollectionsOutlined from '@mui/icons-material/CollectionsOutlined';
import Collections from '@mui/icons-material/Collections';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import Category from '@mui/icons-material/Category';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import FactCheck from '@mui/icons-material/FactCheck';

export interface TabIconPair { outline: React.ElementType; solid: React.ElementType }

export const TAB_ICONS = {
  // announcement composer
  setup: { outline: SettingsOutlined, solid: Settings },
  timing: { outline: CalendarMonthOutlined, solid: CalendarMonth },
  content: { outline: ArticleOutlined, solid: Article },
  look: { outline: PaletteOutlined, solid: Palette },
  actions: { outline: TouchAppOutlined, solid: TouchApp },
  behavior: { outline: DisplaySettingsOutlined, solid: DisplaySettings },
  audience: { outline: PeopleAltOutlined, solid: PeopleAlt },
  // brand form
  specs: { outline: BadgeOutlined, solid: Badge },
  splash: { outline: PhoneIphoneOutlined, solid: PhoneIphone },
  colors: { outline: BrushOutlined, solid: Brush },
  logos: { outline: CollectionsOutlined, solid: Collections },
  models: { outline: CategoryOutlined, solid: Category },
  processes: { outline: FactCheckOutlined, solid: FactCheck },
} satisfies Record<string, TabIconPair>;
