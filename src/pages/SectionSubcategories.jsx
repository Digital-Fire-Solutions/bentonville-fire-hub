import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ChevronRight, Activity, Flame, Search, Home } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import FavoriteButton from '../components/protocols/FavoriteButton';

const EMS_SECTIONS = {
  'General Guidelines': {
    icon: '📋',
    color: 'from-blue-600 to-blue-700',
    subcategories: [
      'Universal Patient Care',
      'Chemical Exposure (HazMat)',
      'Chemical Sedation for Violent Patients',
      'Pain Management',
      'Spinal Restriction',
      'Treat in Place Protocol',
      'Vascular Access'
    ]
  },
  'Respiratory': {
    icon: '🫁',
    color: 'from-cyan-600 to-cyan-700',
    subcategories: [
      'Oxygen Administration',
      'General Airway Management',
      'Advanced Airway Management',
      'Pharmacological Assisted Intubation',
      'Allergic Reaction',
      'Asthma',
      'COPD',
      'Pulmonary Edema',
      'Stridor'
    ]
  },
  'Cardiac/Resuscitation': {
    icon: '❤️',
    color: 'from-red-600 to-red-700',
    subcategories: [
      'AHA Guidelines',
      'Acute Coronary Syndrome',
      'Cardio Pulmonary Resuscitation',
      'Death/Withholding Resuscitation',
      'DNR',
      'Termination of Resuscitation',
      'Asystole',
      'Bradycardia',
      'Cardiac Arrest',
      'Post Resuscitation',
      'PEA',
      'Tachycardia',
      'V-Fib/V-Tach'
    ]
  },
  'Medical/Environmental': {
    icon: '🏥',
    color: 'from-green-600 to-green-700',
    subcategories: [
      'Abdominal Pain',
      'Altered Level of Consciousness',
      'Bites, Stings, and Envenomation',
      'Diabetic Emergencies',
      'Fever',
      'Heat Emergencies',
      'Hypertension-Symptomatic',
      'Hypotension-Symptomatic',
      'Hypothermia',
      'Nausea-Vomiting-Diarrhea',
      'Near Drowning/Drowning',
      'Overdose/Toxic Exposure',
      'Seizure',
      'Sepsis',
      'Stroke/CVA',
      'Syncope'
    ]
  },
  'Behavioral': {
    icon: '🧠',
    color: 'from-purple-600 to-purple-700',
    subcategories: [
      'Chemical Sedation for Violent Patient'
    ]
  },
  'Trauma': {
    icon: '🩹',
    color: 'from-orange-600 to-orange-700',
    subcategories: [
      'Burns',
      'Chest Trauma',
      'Trauma Destination',
      'GCS',
      'Diving Emergencies',
      'Crush Syndrome',
      'Extremity Trauma',
      'Shock-Trauma',
      'Taser Removal',
      'Trauma',
      'Traumatic Brain Injury'
    ]
  },
  'Obstetrics': {
    icon: '🤰',
    color: 'from-pink-600 to-pink-700',
    subcategories: [
      'Childbirth',
      '1st & 2nd Trimester Complications',
      '3rd Trimester Complications',
      'Preterm Birth',
      'Multiple Babies',
      'Prolapsed Cord',
      'Shoulder Dystocia',
      'Breech',
      'Postpartum Care',
      'Newborn Resuscitation'
    ]
  },
  'Pediatric': {
    icon: '🧸',
    color: 'from-indigo-600 to-indigo-700',
    subcategories: [
      'Universal Patient Care-Pediatric',
      'Airway Management-Pediatric',
      'Allergic Reaction-Pediatric',
      'Asthma-Pediatric',
      'Asystole/PEA-Pediatric',
      'Bradycardia-Pediatric',
      'Diabetic Emergencies-Pediatric',
      'Multiple Trauma-Pediatric',
      'Overdose/Toxic Exposure-Pediatric',
      'Seizure-Pediatric',
      'Stridor-Pediatric',
      'Tachycardia-Pediatric',
      'V-Fib/V-Tach-Pediatric'
    ]
  },
  'Medications': {
    icon: '💊',
    color: 'from-emerald-600 to-emerald-700',
    subcategories: [
      'Introduction',
      'Acetaminophen',
      'Adenosine',
      'Albuterol',
      'Amiodarone',
      'Aspirin',
      'Atropine Sulfate',
      'Calcium Chloride',
      'Cefazolin (Ancef)',
      'Cyanokit Guidelines',
      'Dexamethasone (Decadron)',
      'Dextrose 10%',
      'Diltiazem (Cardizem)',
      'Diphenhydramine (Benadryl)',
      'Dopamine',
      'Epinephrine (Adrenalin)',
      'Etomidate (Amidate)',
      'Fentanyl',
      'Furosemide (Lasix)',
      'Glucagon',
      'Ipratropium (Atrovent)',
      'Ketamine',
      'Toradol (Ketorolac)',
      'Labetalol',
      'Lidocaine',
      'Lorazepam (Ativan)',
      'Magnesium Sulfate',
      'Midazolam (Versed)',
      'Morphine',
      'Naloxone (Narcan)',
      'Nitroglycerin',
      'Norepinephrine (Levophed)',
      'Ondansetron (Zofran)',
      'Racemic Epinephrine',
      'Rocuronium Bromide',
      'Sodium Bicarbonate 8.4%',
      'Succinylcholine',
      'Tranexamic Acid (TXA)'
    ]
  },
  'Appendices': {
    icon: '📚',
    color: 'from-amber-600 to-amber-700',
    subcategories: [
      'Appendices Introduction',
      'Universal Precautions',
      '12 Lead EKG',
      'Abdominal Aortic and Junctional Tourniquet',
      'APGAR Scoring System',
      'Blood Draw',
      'Blood Glucose Analysis',
      'Capnography and ETCO2',
      'Carbon Monoxide Oximetry',
      'Chest Decompression',
      'CPAP/BiPAP',
      'Cricothyrotomy-Needle',
      'Cricothyrotomy-Surgical',
      'Crime Scene',
      'Cyano Kit',
      'Emergency Decon',
      'Electrical Therapy',
      'Dual Sequential Defibrillation',
      'GCS',
      'Intubation-Nasotracheal',
      'Intubation-Orotracheal',
      'IO Access',
      'IV Access-Existing Central Line',
      'IV Access-External Jugular',
      'LVAD',
      'Mechanical Ventilation',
      'Medication Administration',
      'MIST Report',
      'Pulsara',
      'Physician On Scene',
      'Pulse Oximetry',
      'Push-Dose Vasopressor',
      'Restraints',
      'Rule of Nines',
      'SAM Pelvic Sling',
      'BEFAST Stroke Scale',
      'Supraglottic Airway',
      'Toxicology Syndromes',
      'Trauma Alert',
      'Trauma Score-Adult',
      'Triage'
    ]
  }
};

export default function SectionSubcategories() {
  const location = useLocation();
  const urlParams = new URLSearchParams(location.search);
  const type = urlParams.get('type') || 'EMS';
  const section = urlParams.get('section') || '';
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const user = await base44.auth.me();
      setCurrentUser(user);
    };
    fetchUser();
  }, []);

  const { data: preferences } = useQuery({
    queryKey: ['user-preferences', currentUser?.email],
    queryFn: async () => {
      if (!currentUser?.email) return null;
      const prefs = await base44.entities.UserPreferences.filter({ created_by: currentUser.email });
      return prefs[0] || null;
    },
    enabled: !!currentUser?.email
  });

  const favoriteSubcategories = preferences?.favorite_subcategories || [];

  const updateFavoritesMutation = useMutation({
    mutationFn: async (data) => {
      if (preferences?.id) {
        return base44.entities.UserPreferences.update(preferences.id, data);
      } else {
        return base44.entities.UserPreferences.create(data);
      }
    },
    onSuccess: () => queryClient.invalidateQueries(['user-preferences'])
  });

  const toggleSubcategoryFavorite = (subcategory) => {
    const subcategoryId = `${type}-${section}-${subcategory}`;
    const newFavorites = favoriteSubcategories.includes(subcategoryId)
      ? favoriteSubcategories.filter(id => id !== subcategoryId)
      : [...favoriteSubcategories, subcategoryId];
    updateFavoritesMutation.mutate({ favorite_subcategories: newFavorites });
  };
  
  const sectionData = EMS_SECTIONS[section] || { icon: '📁', color: 'from-slate-600 to-slate-700', subcategories: [] };
  const backUrl = type === 'EMS' ? createPageUrl('EMSProtocols') : createPageUrl('FireSOGs');
  const typeColor = type === 'EMS' ? 'red' : 'orange';

  const filteredSubcategories = sectionData.subcategories.filter(sub =>
    sub.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <Home className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <Link to={backUrl}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
            </div>
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 bg-${typeColor}-600 rounded-lg flex items-center justify-center`}
                   style={{ backgroundColor: type === 'EMS' ? '#dc2626' : '#ea580c' }}>
                {type === 'EMS' ? (
                  <Activity className="w-7 h-7 text-white" />
                ) : (
                  <Flame className="w-7 h-7 text-white" />
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">{section}</h1>
                <p className="text-slate-400 text-sm">{type} Protocols</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h2 className="text-3xl font-bold text-white mb-2">Select a Subcategory</h2>
          <p className="text-slate-400">Choose a subcategory to view protocols</p>
        </motion.div>

        {/* Search Bar */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="relative max-w-2xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search subcategories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
            />
          </div>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubcategories.map((subcategory, index) => (
            <motion.div
              key={subcategory}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
            >
              <div className="group relative overflow-hidden rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all duration-300 hover:shadow-xl hover:shadow-slate-900/50">
                <div className={`absolute inset-0 bg-gradient-to-br ${sectionData.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>
                
                <div className="relative p-5">
                  <div className="flex items-center justify-between">
                    <Link 
                      to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}
                      className="flex-1"
                    >
                      <h3 className="text-lg font-semibold text-white group-hover:text-white transition-colors">
                        {subcategory}
                      </h3>
                    </Link>
                    <div className="flex items-center gap-2">
                      <FavoriteButton
                        isFavorite={favoriteSubcategories.includes(`${type}-${section}-${subcategory}`)}
                        onToggle={() => toggleSubcategoryFavorite(subcategory)}
                        size="sm"
                      />
                      <Link to={`${createPageUrl('ProtocolSection')}?type=${type}&section=${encodeURIComponent(section)}&subcategory=${encodeURIComponent(subcategory)}`}>
                        <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-white group-hover:translate-x-1 transition-all duration-300" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}