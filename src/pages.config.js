import Home from './pages/Home';
import ProtocolSection from './pages/ProtocolSection';
import SectionSubcategories from './pages/SectionSubcategories';
import Weather from './pages/Weather';
import Events from './pages/Events';
import Training from './pages/Training';
import Settings from './pages/Settings';
import EMSProtocols from './pages/EMSProtocols';
import FireSOGs from './pages/FireSOGs';
import AdminDashboard from './pages/AdminDashboard';
import NotificationCenter from './pages/NotificationCenter';
import Profile from './pages/Profile';
import PediatricReference from './pages/PediatricReference';
import FeedbackDashboard from './pages/FeedbackDashboard';
import DepartmentChecks from './pages/DepartmentChecks';
import EmployeeScheduler from './pages/EmployeeScheduler';
import Reports from './pages/Reports';
import Alerts from './pages/Alerts';
import Analytics from './pages/Analytics';
import __Layout from './Layout.jsx';


export const PAGES = {
    "Home": Home,
    "ProtocolSection": ProtocolSection,
    "SectionSubcategories": SectionSubcategories,
    "Weather": Weather,
    "Events": Events,
    "Training": Training,
    "Settings": Settings,
    "EMSProtocols": EMSProtocols,
    "FireSOGs": FireSOGs,
    "AdminDashboard": AdminDashboard,
    "NotificationCenter": NotificationCenter,
    "Profile": Profile,
    "PediatricReference": PediatricReference,
    "FeedbackDashboard": FeedbackDashboard,
    "DepartmentChecks": DepartmentChecks,
    "EmployeeScheduler": EmployeeScheduler,
    "Reports": Reports,
    "Alerts": Alerts,
    "Analytics": Analytics,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};