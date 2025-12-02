import Home from './pages/Home';
import EMSProtocols from './pages/EMSProtocols';
import FireSOGs from './pages/FireSOGs';
import ProtocolSection from './pages/ProtocolSection';
import SectionSubcategories from './pages/SectionSubcategories';
import Weather from './pages/Weather';
import Events from './pages/Events';


export const PAGES = {
    "Home": Home,
    "EMSProtocols": EMSProtocols,
    "FireSOGs": FireSOGs,
    "ProtocolSection": ProtocolSection,
    "SectionSubcategories": SectionSubcategories,
    "Weather": Weather,
    "Events": Events,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
};