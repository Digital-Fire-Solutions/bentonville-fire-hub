import AdminDashboard from './pages/AdminDashboard';
import Alerts from './pages/Alerts';
import Analytics from './pages/Analytics';
import DepartmentChecks from './pages/DepartmentChecks';
import EMSProtocols from './pages/EMSProtocols';
import EmployeeScheduler from './pages/EmployeeScheduler';
import Events from './pages/Events';
import FeedbackDashboard from './pages/FeedbackDashboard';
import FireSOGs from './pages/FireSOGs';
import Home from './pages/Home';
import NotificationCenter from './pages/NotificationCenter';
import PediatricReference from './pages/PediatricReference';
import Profile from './pages/Profile';
import Reports from './pages/Reports';
import SectionSubcategories from './pages/SectionSubcategories';
import Settings from './pages/Settings';
import Training from './pages/Training';
import Weather from './pages/Weather';
import ProtocolSection from './pages/ProtocolSection';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Alerts": Alerts,
    "Analytics": Analytics,
    "DepartmentChecks": DepartmentChecks,
    "EMSProtocols": EMSProtocols,
    "EmployeeScheduler": EmployeeScheduler,
    "Events": Events,
    "FeedbackDashboard": FeedbackDashboard,
    "FireSOGs": FireSOGs,
    "Home": Home,
    "NotificationCenter": NotificationCenter,
    "PediatricReference": PediatricReference,
    "Profile": Profile,
    "Reports": Reports,
    "SectionSubcategories": SectionSubcategories,
    "Settings": Settings,
    "Training": Training,
    "Weather": Weather,
    "ProtocolSection": ProtocolSection,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};