import Home from './pages/Home';
import EMSProtocols from './pages/EMSProtocols';
import FireSOGs from './pages/FireSOGs';
import ProtocolSection from './pages/ProtocolSection';
import SectionSubcategories from './pages/SectionSubcategories';
import Weather from './pages/Weather';
import Events from './pages/Events';
import Training from './pages/Training';
import Settings from './pages/Settings';


export const PAGES = {
    "Home": Home,
    "EMSProtocols": EMSProtocols,
    "FireSOGs": FireSOGs,
    "ProtocolSection": ProtocolSection,
    "SectionSubcategories": SectionSubcategories,
    "Weather": Weather,
    "Events": Events,
    "Training": Training,
    "Settings": Settings,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
};