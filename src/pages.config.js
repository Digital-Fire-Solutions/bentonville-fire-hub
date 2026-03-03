/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import AdminDashboard from './pages/AdminDashboard';
import Alerts from './pages/Alerts';
import Analytics from './pages/Analytics';
import ApparatusDetail from './pages/ApparatusDetail';
import CategoryDetail from './pages/CategoryDetail';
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
import ProtocolSection from './pages/ProtocolSection';
import Reports from './pages/Reports';
import SectionSubcategories from './pages/SectionSubcategories';
import Settings from './pages/Settings';
import Weather from './pages/Weather';
import Training from './pages/Training';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Alerts": Alerts,
    "Analytics": Analytics,
    "ApparatusDetail": ApparatusDetail,
    "CategoryDetail": CategoryDetail,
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
    "ProtocolSection": ProtocolSection,
    "Reports": Reports,
    "SectionSubcategories": SectionSubcategories,
    "Settings": Settings,
    "Weather": Weather,
    "Training": Training,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};