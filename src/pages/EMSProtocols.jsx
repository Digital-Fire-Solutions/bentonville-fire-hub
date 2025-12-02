import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { ArrowLeft, Activity, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { Input } from '@/components/ui/input';
import SectionCard from '../components/protocols/SectionCard';

const EMS_SECTIONS = [
  { 
    name: 'General Guidelines', 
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
  { 
    name: 'Respiratory', 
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
  { 
    name: 'Cardiac/Resuscitation', 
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
  { 
    name: 'Medical/Environmental', 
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
  { 
    name: 'Behavioral', 
    icon: '🧠', 
    color: 'from-purple-600 to-purple-700',
    subcategories: [
      'Chemical Sedation for Violent Patient'
    ]
  },
  { 
    name: 'Trauma', 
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
  { 
    name: 'Obstetrics', 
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
  { 
    name: 'Pediatric', 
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
  { 
    name: 'Medications', 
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
  { 
    name: 'Appendices', 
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
  },

];

export default function EMSProtocols() {
  const [searchQuery, setSearchQuery] = useState('');

  // Filter sections and subcategories based on search
  const getFilteredResults = () => {
    if (!searchQuery.trim()) return { sections: EMS_SECTIONS, subcategoryMatches: [] };
    
    const query = searchQuery.toLowerCase();
    const subcategoryMatches = [];
    
    const filteredSections = EMS_SECTIONS.filter(section => {
      const sectionMatches = section.name.toLowerCase().includes(query);
      
      // Check subcategories
      if (section.subcategories) {
        section.subcategories.forEach(sub => {
          if (sub.toLowerCase().includes(query)) {
            subcategoryMatches.push({ subcategory: sub, section: section.name, color: section.color });
          }
        });
      }
      
      return sectionMatches;
    });
    
    return { sections: filteredSections, subcategoryMatches };
  };

  const { sections: filteredSections, subcategoryMatches } = getFilteredResults();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <div className="bg-slate-950/50 backdrop-blur-sm border-b border-slate-700/50 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to={createPageUrl('Home')}>
                <button className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
                  <ArrowLeft className="w-6 h-6 text-slate-400 hover:text-white" />
                </button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-red-600 rounded-lg flex items-center justify-center">
                  <Activity className="w-7 h-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight">EMS Protocols</h1>
                  <p className="text-slate-400 text-sm">Emergency Medical Services</p>
                </div>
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
          <h2 className="text-3xl font-bold text-white mb-2">Select a Section</h2>
          <p className="text-slate-400">Choose a protocol category to view documents</p>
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
              placeholder="Search sections or subcategories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-12 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-400 h-12 text-lg"
            />
          </div>
        </motion.div>

        {/* Subcategory Matches */}
        {subcategoryMatches.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-slate-300 mb-4">Matching Subcategories</h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subcategoryMatches.map((match, index) => (
                <motion.div
                  key={`${match.section}-${match.subcategory}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                >
                  <Link to={`${createPageUrl('ProtocolSection')}?type=EMS&section=${encodeURIComponent(match.section)}&subcategory=${encodeURIComponent(match.subcategory)}`}>
                    <div className="group relative overflow-hidden rounded-xl bg-slate-800/50 border border-slate-700/50 hover:border-slate-600 transition-all duration-300 hover:shadow-xl hover:shadow-slate-900/50">
                      <div className={`absolute inset-0 bg-gradient-to-br ${match.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>
                      <div className="relative p-4">
                        <h4 className="text-white font-medium">{match.subcategory}</h4>
                        <p className="text-slate-400 text-sm">{match.section}</p>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Sections */}
        {filteredSections.length > 0 && (
          <>
            {subcategoryMatches.length > 0 && (
              <h3 className="text-lg font-semibold text-slate-300 mb-4">Sections</h3>
            )}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSections.map((section, index) => (
                <SectionCard
                  key={section.name}
                  section={section}
                  type="EMS"
                  index={index}
                />
              ))}
            </div>
          </>
        )}

        {filteredSections.length === 0 && subcategoryMatches.length === 0 && searchQuery && (
          <div className="text-center py-16">
            <Search className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-white mb-2">No results found</h3>
            <p className="text-slate-400">Try a different search term</p>
          </div>
        )}
      </div>
    </div>
  );
}