/**
 * Standard fire apparatus daily check templates based on NFPA 1911/1915 guidelines.
 * Organized as: category_type → subcategory → items
 * 
 * Apparatus types: Engine, Medic/Ambulance, Ladder/Truck, Rescue, Tanker, Brush
 */

export const CATEGORY_TYPES = [
  { value: 'engine_powertrain', label: 'Engine & Powertrain', icon: '⚙️', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { value: 'cab_controls', label: 'Cab & Controls', icon: '🎛️', color: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30' },
  { value: 'brakes_suspension', label: 'Brakes & Suspension', icon: '🛞', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  { value: 'exterior_lighting', label: 'Exterior & Lighting', icon: '💡', color: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
  { value: 'pump_water', label: 'Pump & Water Systems', icon: '💧', color: 'bg-sky-500/20 text-sky-300 border-sky-500/30' },
  { value: 'aerial_hydraulic', label: 'Aerial & Hydraulic', icon: '🏗️', color: 'bg-orange-500/20 text-orange-300 border-orange-500/30' },
  { value: 'hose_nozzles', label: 'Hose & Nozzles', icon: '🚿', color: 'bg-teal-500/20 text-teal-300 border-teal-500/30' },
  { value: 'scba_safety', label: 'SCBA & Safety Gear', icon: '🪖', color: 'bg-red-500/20 text-red-300 border-red-500/30' },
  { value: 'ems_medical', label: 'EMS & Medical', icon: '🏥', color: 'bg-pink-500/20 text-pink-300 border-pink-500/30' },
  { value: 'tools_equipment', label: 'Tools & Equipment', icon: '🔧', color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  { value: 'communications', label: 'Communications', icon: '📻', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
];

export const CATEGORY_SUBCATEGORIES = {
  engine_powertrain: ['Fluids', 'Belts & Hoses', 'Battery', 'Fuel System'],
  cab_controls: ['Gauges & Panels', 'Seats & Belts', 'Visibility', 'HVAC & Accessories'],
  brakes_suspension: ['Air Brakes', 'Parking Brake', 'Tires & Wheels', 'Suspension'],
  exterior_lighting: ['Emergency Lights', 'Scene Lights', 'Running Lights', 'Body & Compartments'],
  pump_water: ['Pump Operation', 'Valves & Intakes', 'Tank & Plumbing', 'Primer'],
  aerial_hydraulic: ['Hydraulic Fluid', 'Aerial Operation', 'Outriggers', 'Torque Box'],
  hose_nozzles: ['Attack Lines', 'Supply Lines', 'Specialty Lines', 'Nozzles & Appliances'],
  scba_safety: ['SCBA Units', 'Spare Cylinders', 'Personal Protective Equipment', 'Rescue Equipment'],
  ems_medical: ['AED / Monitor', 'Airway', 'Medications & Bags', 'Stretcher & Immobilization'],
  tools_equipment: ['Power Tools', 'Hand Tools', 'Ladders', 'Lighting & Salvage'],
  communications: ['Radios', 'Mobile Command', 'Thermal Imaging'],
};

// --- TEMPLATES ---

export const ENGINE_TEMPLATE = [
  // Engine & Powertrain → Fluids
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Engine Oil', label: 'Engine Oil Level', input_type: 'pass_fail', order: 1 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Coolant Level', label: 'Coolant / Radiator Level', input_type: 'pass_fail', order: 2 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Transmission Fluid', label: 'Transmission Fluid Level', input_type: 'pass_fail', order: 3 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Power Steering Fluid', label: 'Power Steering Fluid', input_type: 'pass_fail', order: 4 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'DEF Level', label: 'DEF Tank Level', input_type: 'pass_fail', order: 5 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Hydraulic Fluid Engine', label: 'Hydraulic Fluid Level', input_type: 'pass_fail', order: 6 },
  // Engine & Powertrain → Belts & Hoses
  { category_type: 'engine_powertrain', subcategory: 'Belts & Hoses', name: 'Drive Belts', label: 'Drive Belts - Condition', input_type: 'pass_fail', order: 7 },
  { category_type: 'engine_powertrain', subcategory: 'Belts & Hoses', name: 'Coolant Hoses', label: 'Coolant Hoses - No Leaks', input_type: 'pass_fail', order: 8 },
  // Engine & Powertrain → Battery
  { category_type: 'engine_powertrain', subcategory: 'Battery', name: 'Battery Terminals', label: 'Battery Terminals - Clean & Secure', input_type: 'pass_fail', order: 9 },
  { category_type: 'engine_powertrain', subcategory: 'Battery', name: 'Battery Charge', label: 'Battery Charge / Voltage', input_type: 'pass_fail', order: 10 },
  // Engine & Powertrain → Fuel
  { category_type: 'engine_powertrain', subcategory: 'Fuel System', name: 'Fuel Level', label: 'Fuel Level', input_type: 'numeric', unit: '%', order: 11 },
  { category_type: 'engine_powertrain', subcategory: 'Fuel System', name: 'Fuel Leaks', label: 'Fuel System - No Leaks', input_type: 'pass_fail', order: 12 },

  // Cab & Controls → Gauges
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Air Gauge', label: 'Air Pressure Gauge', input_type: 'numeric', unit: 'PSI', order: 1 },
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Voltmeter', label: 'Voltmeter Reading', input_type: 'numeric', unit: 'V', order: 2 },
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Engine Gauges', label: 'All Engine Gauges - Normal', input_type: 'pass_fail', order: 3 },
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Warning Lights', label: 'No Warning Lights Illuminated', input_type: 'pass_fail', order: 4 },
  // Cab & Controls → Seats & Belts
  { category_type: 'cab_controls', subcategory: 'Seats & Belts', name: 'Seat Belts', label: 'All Seat Belts - Functional', input_type: 'pass_fail', order: 5 },
  { category_type: 'cab_controls', subcategory: 'Seats & Belts', name: 'Seat Adjustment', label: 'Driver Seat Properly Adjusted', input_type: 'pass_fail', order: 6 },
  // Cab & Controls → Visibility
  { category_type: 'cab_controls', subcategory: 'Visibility', name: 'Windshield', label: 'Windshield - No Cracks', input_type: 'pass_fail', order: 7 },
  { category_type: 'cab_controls', subcategory: 'Visibility', name: 'Wipers', label: 'Windshield Wipers & Washer Fluid', input_type: 'pass_fail', order: 8 },
  { category_type: 'cab_controls', subcategory: 'Visibility', name: 'Mirrors', label: 'All Mirrors - Clean & Adjusted', input_type: 'pass_fail', order: 9 },
  // Cab & Controls → HVAC
  { category_type: 'cab_controls', subcategory: 'HVAC & Accessories', name: 'Horn', label: 'Horn - Functional', input_type: 'pass_fail', order: 10 },
  { category_type: 'cab_controls', subcategory: 'HVAC & Accessories', name: 'HVAC', label: 'Heating / AC - Functional', input_type: 'pass_fail', order: 11 },
  { category_type: 'cab_controls', subcategory: 'HVAC & Accessories', name: 'Odometer', label: 'Odometer Reading', input_type: 'numeric', unit: 'mi', order: 12 },

  // Brakes & Suspension → Air Brakes
  { category_type: 'brakes_suspension', subcategory: 'Air Brakes', name: 'Air Build Time', label: 'Air Pressure Build - 90 PSI < 2 min', input_type: 'pass_fail', order: 1 },
  { category_type: 'brakes_suspension', subcategory: 'Air Brakes', name: 'Air Leakage', label: 'Air Pressure Drop - No Leaks', input_type: 'pass_fail', order: 2 },
  { category_type: 'brakes_suspension', subcategory: 'Air Brakes', name: 'Low Air Warning', label: 'Low Air Warning Light/Buzzer', input_type: 'pass_fail', order: 3 },
  // Brakes & Suspension → Parking Brake
  { category_type: 'brakes_suspension', subcategory: 'Parking Brake', name: 'Parking Brake Test', label: 'Parking Brake - Holds Fully', input_type: 'pass_fail', order: 4 },
  // Brakes & Suspension → Tires
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Front Left Tire PSI', label: 'Front Left Tire PSI', input_type: 'numeric', unit: 'PSI', order: 5 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Front Right Tire PSI', label: 'Front Right Tire PSI', input_type: 'numeric', unit: 'PSI', order: 6 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Rear Left Outer Tire PSI', label: 'Rear Left Outer PSI', input_type: 'numeric', unit: 'PSI', order: 7 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Rear Left Inner Tire PSI', label: 'Rear Left Inner PSI', input_type: 'numeric', unit: 'PSI', order: 8 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Rear Right Outer Tire PSI', label: 'Rear Right Outer PSI', input_type: 'numeric', unit: 'PSI', order: 9 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Rear Right Inner Tire PSI', label: 'Rear Right Inner PSI', input_type: 'numeric', unit: 'PSI', order: 10 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Tire Condition', label: 'All Tires - Tread & Sidewall OK', input_type: 'pass_fail', order: 11 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Lug Nuts', label: 'Lug Nuts - Secure & Marked', input_type: 'pass_fail', order: 12 },
  // Brakes & Suspension → Suspension
  { category_type: 'brakes_suspension', subcategory: 'Suspension', name: 'Suspension Condition', label: 'Suspension - No Visible Damage', input_type: 'pass_fail', order: 13 },

  // Exterior & Lighting → Emergency Lights
  { category_type: 'exterior_lighting', subcategory: 'Emergency Lights', name: 'Emergency Lights', label: 'Emergency Warning Lights - All Functional', input_type: 'pass_fail', order: 1 },
  { category_type: 'exterior_lighting', subcategory: 'Emergency Lights', name: 'Siren', label: 'Siren - All Tones Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'exterior_lighting', subcategory: 'Emergency Lights', name: 'Air Horn', label: 'Air Horn - Functional', input_type: 'pass_fail', order: 3 },
  // Exterior & Lighting → Scene Lights
  { category_type: 'exterior_lighting', subcategory: 'Scene Lights', name: 'Scene Lights', label: 'Scene Lights - All Functional', input_type: 'pass_fail', order: 4 },
  { category_type: 'exterior_lighting', subcategory: 'Scene Lights', name: 'Flood Lights', label: 'Flood Lights / Ground Lights', input_type: 'pass_fail', order: 5 },
  // Exterior & Lighting → Running Lights
  { category_type: 'exterior_lighting', subcategory: 'Running Lights', name: 'Headlights', label: 'Headlights - High & Low Beam', input_type: 'pass_fail', order: 6 },
  { category_type: 'exterior_lighting', subcategory: 'Running Lights', name: 'Brake Lights', label: 'Brake Lights & Turn Signals', input_type: 'pass_fail', order: 7 },
  { category_type: 'exterior_lighting', subcategory: 'Running Lights', name: 'Reverse Lights', label: 'Reverse Lights & Alarm', input_type: 'pass_fail', order: 8 },
  // Exterior & Lighting → Body
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Compartment Doors', label: 'All Compartment Doors - Latch & Seal', input_type: 'pass_fail', order: 9 },
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Body Damage', label: 'Body - No New Damage', input_type: 'pass_fail', order: 10 },
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Ground Ladders Secured', label: 'Ground Ladders - Secured in Mounts', input_type: 'pass_fail', order: 11 },
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Step Lights', label: 'Step Lights & Handrails', input_type: 'pass_fail', order: 12 },

  // Pump & Water → Pump Operation
  { category_type: 'pump_water', subcategory: 'Pump Operation', name: 'Pump Engage', label: 'Pump Engages Properly', input_type: 'pass_fail', order: 1 },
  { category_type: 'pump_water', subcategory: 'Pump Operation', name: 'Pump Panel Gauges', label: 'Pump Panel Gauges - Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'pump_water', subcategory: 'Pump Operation', name: 'Pump Pressure Relief', label: 'Pressure Relief / Governor', input_type: 'pass_fail', order: 3 },
  { category_type: 'pump_water', subcategory: 'Pump Operation', name: 'Pump Gear Indicator', label: 'Pump Gear Shift Indicator', input_type: 'pass_fail', order: 4 },
  // Pump & Water → Valves
  { category_type: 'pump_water', subcategory: 'Valves & Intakes', name: 'Discharge Valves', label: 'All Discharge Valves - Open/Close OK', input_type: 'pass_fail', order: 5 },
  { category_type: 'pump_water', subcategory: 'Valves & Intakes', name: 'Intake Valves', label: 'All Intake Valves - Open/Close OK', input_type: 'pass_fail', order: 6 },
  { category_type: 'pump_water', subcategory: 'Valves & Intakes', name: 'Suction Connections', label: 'Suction Inlets - Caps & Gaskets Present', input_type: 'pass_fail', order: 7 },
  // Pump & Water → Tank
  { category_type: 'pump_water', subcategory: 'Tank & Plumbing', name: 'Tank Water Level', label: 'Booster Tank Water Level', input_type: 'numeric', unit: 'gal', order: 8 },
  { category_type: 'pump_water', subcategory: 'Tank & Plumbing', name: 'Tank to Pump Valve', label: 'Tank-to-Pump Valve - Functional', input_type: 'pass_fail', order: 9 },
  { category_type: 'pump_water', subcategory: 'Tank & Plumbing', name: 'Pump Leaks', label: 'Pump Body - No Leaks', input_type: 'pass_fail', order: 10 },
  // Pump & Water → Primer
  { category_type: 'pump_water', subcategory: 'Primer', name: 'Primer Oil', label: 'Primer Pump Oil Level', input_type: 'pass_fail', order: 11 },
  { category_type: 'pump_water', subcategory: 'Primer', name: 'Primer Operation', label: 'Primer Pump - Operational', input_type: 'pass_fail', order: 12 },

  // Hose & Nozzles → Attack Lines
  { category_type: 'hose_nozzles', subcategory: 'Attack Lines', name: '1.75" Hose Load', label: '1¾" Attack Line - Load Secure', input_type: 'pass_fail', order: 1 },
  { category_type: 'hose_nozzles', subcategory: 'Attack Lines', name: '2.5" Hose Load', label: '2½" Attack Line - Load Secure', input_type: 'pass_fail', order: 2 },
  { category_type: 'hose_nozzles', subcategory: 'Attack Lines', name: 'Booster Line', label: 'Booster/Reel Line - Condition', input_type: 'pass_fail', order: 3 },
  // Hose & Nozzles → Supply Lines
  { category_type: 'hose_nozzles', subcategory: 'Supply Lines', name: '5" Supply Hose', label: '5" LDH Supply Hose - Present & Secure', input_type: 'pass_fail', order: 4 },
  { category_type: 'hose_nozzles', subcategory: 'Supply Lines', name: 'Supply Couplings', label: 'Supply Hose Couplings - No Damage', input_type: 'pass_fail', order: 5 },
  // Hose & Nozzles → Nozzles
  { category_type: 'hose_nozzles', subcategory: 'Nozzles & Appliances', name: 'Attack Nozzle', label: 'Attack Nozzle - Adjusts & Shuts Off', input_type: 'pass_fail', order: 6 },
  { category_type: 'hose_nozzles', subcategory: 'Nozzles & Appliances', name: 'Master Stream', label: 'Deck Gun / Master Stream - Functional', input_type: 'pass_fail', order: 7 },
  { category_type: 'hose_nozzles', subcategory: 'Nozzles & Appliances', name: 'Gated Wye', label: 'Gated Wye & Adapters - Present', input_type: 'pass_fail', order: 8 },
  { category_type: 'hose_nozzles', subcategory: 'Nozzles & Appliances', name: 'Hydrant Wrench', label: 'Hydrant Wrench & Adaptors', input_type: 'pass_fail', order: 9 },

  // SCBA & Safety
  { category_type: 'scba_safety', subcategory: 'SCBA Units', name: 'SCBA Count', label: 'SCBA Units - Count & Condition', input_type: 'pass_fail', order: 1 },
  { category_type: 'scba_safety', subcategory: 'SCBA Units', name: 'SCBA Cylinder Pressure', label: 'SCBA Cylinder Pressure - Full', input_type: 'pass_fail', order: 2 },
  { category_type: 'scba_safety', subcategory: 'SCBA Units', name: 'SCBA Facepieces', label: 'SCBA Facepieces - Clean & Sealed', input_type: 'pass_fail', order: 3 },
  { category_type: 'scba_safety', subcategory: 'SCBA Units', name: 'SCBA PASS Device', label: 'PASS Devices - Functional', input_type: 'pass_fail', order: 4 },
  { category_type: 'scba_safety', subcategory: 'Spare Cylinders', name: 'Spare SCBA Cylinders', label: 'Spare SCBA Cylinders - Full & Secured', input_type: 'pass_fail', order: 5 },
  { category_type: 'scba_safety', subcategory: 'Personal Protective Equipment', name: 'Turnout Gear', label: 'Turnout Gear - Present & Serviceable', input_type: 'pass_fail', order: 6 },
  { category_type: 'scba_safety', subcategory: 'Personal Protective Equipment', name: 'Helmets', label: 'Helmets - Present & Serviceable', input_type: 'pass_fail', order: 7 },
  { category_type: 'scba_safety', subcategory: 'Personal Protective Equipment', name: 'Gloves & Hood', label: 'Gloves & Nomex Hood - Present', input_type: 'pass_fail', order: 8 },
  { category_type: 'scba_safety', subcategory: 'Rescue Equipment', name: 'Life Safety Rope', label: 'Life Safety Rope - Bag & Condition', input_type: 'pass_fail', order: 9 },
  { category_type: 'scba_safety', subcategory: 'Rescue Equipment', name: 'TIC', label: 'Thermal Imaging Camera - Battery & Function', input_type: 'pass_fail', order: 10 },

  // Tools & Equipment → Power Tools
  { category_type: 'tools_equipment', subcategory: 'Power Tools', name: 'Hydraulic Rescue Tools', label: 'Hydraulic Rescue Tools (Jaws/Cutter) - Functional', input_type: 'pass_fail', order: 1 },
  { category_type: 'tools_equipment', subcategory: 'Power Tools', name: 'Positive Pressure Fan', label: 'Positive Pressure Fan - Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'tools_equipment', subcategory: 'Power Tools', name: 'Chainsaw', label: 'Chainsaw - Fueled & Functional', input_type: 'pass_fail', order: 3 },
  { category_type: 'tools_equipment', subcategory: 'Power Tools', name: 'Generator', label: 'Generator - Oil & Starts', input_type: 'pass_fail', order: 4 },
  // Tools → Hand Tools
  { category_type: 'tools_equipment', subcategory: 'Hand Tools', name: 'Halligan & Flathead Axe', label: 'Halligan Bar & Flathead Axe', input_type: 'pass_fail', order: 5 },
  { category_type: 'tools_equipment', subcategory: 'Hand Tools', name: 'Pike Pole', label: 'Pike Poles - Present', input_type: 'pass_fail', order: 6 },
  { category_type: 'tools_equipment', subcategory: 'Hand Tools', name: 'Irons', label: 'Irons Set - Present & Secured', input_type: 'pass_fail', order: 7 },
  { category_type: 'tools_equipment', subcategory: 'Hand Tools', name: 'Cribbing', label: 'Cribbing Blocks - Present', input_type: 'pass_fail', order: 8 },
  // Tools → Ladders
  { category_type: 'tools_equipment', subcategory: 'Ladders', name: '24ft Extension Ladder', label: '24\' Extension Ladder - Condition & Secured', input_type: 'pass_fail', order: 9 },
  { category_type: 'tools_equipment', subcategory: 'Ladders', name: '14ft Roof Ladder', label: '14\' Roof Ladder - Condition & Secured', input_type: 'pass_fail', order: 10 },
  { category_type: 'tools_equipment', subcategory: 'Ladders', name: 'Attic Ladder', label: 'Attic / Folding Ladder', input_type: 'pass_fail', order: 11 },
  // Tools → Lighting
  { category_type: 'tools_equipment', subcategory: 'Lighting & Salvage', name: 'Portable Lights', label: 'Portable Lights - Charged & Functional', input_type: 'pass_fail', order: 12 },
  { category_type: 'tools_equipment', subcategory: 'Lighting & Salvage', name: 'Salvage Covers', label: 'Salvage Covers - Present', input_type: 'pass_fail', order: 13 },
  { category_type: 'tools_equipment', subcategory: 'Lighting & Salvage', name: 'Extinguishers', label: 'Portable Extinguishers - Charged', input_type: 'pass_fail', order: 14 },

  // Communications
  { category_type: 'communications', subcategory: 'Radios', name: 'Portable Radios', label: 'Portable Radios - Charged & Programmed', input_type: 'pass_fail', order: 1 },
  { category_type: 'communications', subcategory: 'Radios', name: 'Mobile Radio', label: 'Mobile Radio - Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'communications', subcategory: 'Radios', name: 'MDT', label: 'MDT / CAD Terminal - Functional', input_type: 'pass_fail', order: 3 },
];

export const MEDIC_TEMPLATE = [
  // Engine & Powertrain
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Engine Oil', label: 'Engine Oil Level', input_type: 'pass_fail', order: 1 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Coolant Level', label: 'Coolant / Radiator Level', input_type: 'pass_fail', order: 2 },
  { category_type: 'engine_powertrain', subcategory: 'Fluids', name: 'Transmission Fluid', label: 'Transmission Fluid', input_type: 'pass_fail', order: 3 },
  { category_type: 'engine_powertrain', subcategory: 'Fuel System', name: 'Fuel Level', label: 'Fuel Level', input_type: 'numeric', unit: '%', order: 4 },
  { category_type: 'engine_powertrain', subcategory: 'Battery', name: 'Battery', label: 'Battery - Terminals Clean & Charged', input_type: 'pass_fail', order: 5 },
  // Cab & Controls
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Warning Lights', label: 'No Warning Lights Illuminated', input_type: 'pass_fail', order: 1 },
  { category_type: 'cab_controls', subcategory: 'Gauges & Panels', name: 'Odometer', label: 'Odometer Reading', input_type: 'numeric', unit: 'mi', order: 2 },
  { category_type: 'cab_controls', subcategory: 'Seats & Belts', name: 'Seat Belts', label: 'All Seat Belts - Functional', input_type: 'pass_fail', order: 3 },
  { category_type: 'cab_controls', subcategory: 'Visibility', name: 'Wipers & Windows', label: 'Wipers, Washer Fluid & Windows', input_type: 'pass_fail', order: 4 },
  { category_type: 'cab_controls', subcategory: 'HVAC & Accessories', name: 'Horn', label: 'Horn - Functional', input_type: 'pass_fail', order: 5 },
  // Brakes & Tires
  { category_type: 'brakes_suspension', subcategory: 'Air Brakes', name: 'Brake Test', label: 'Brake Test - Normal Stop', input_type: 'pass_fail', order: 1 },
  { category_type: 'brakes_suspension', subcategory: 'Parking Brake', name: 'Parking Brake', label: 'Parking Brake - Holds', input_type: 'pass_fail', order: 2 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Front Left Tire PSI', label: 'Front Left Tire PSI', input_type: 'numeric', unit: 'PSI', order: 3 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Front Right Tire PSI', label: 'Front Right Tire PSI', input_type: 'numeric', unit: 'PSI', order: 4 },
  { category_type: 'brakes_suspension', subcategory: 'Tires & Wheels', name: 'Rear Tires', label: 'Rear Tires - PSI & Condition', input_type: 'pass_fail', order: 5 },
  // Exterior & Lighting
  { category_type: 'exterior_lighting', subcategory: 'Emergency Lights', name: 'Emergency Lights', label: 'Emergency Lights & Siren - All Functional', input_type: 'pass_fail', order: 1 },
  { category_type: 'exterior_lighting', subcategory: 'Scene Lights', name: 'Scene Lights', label: 'Scene Lights - Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'exterior_lighting', subcategory: 'Running Lights', name: 'Running Lights', label: 'Headlights, Brake & Turn Signals', input_type: 'pass_fail', order: 3 },
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Compartments', label: 'All Compartments - Latched & Stocked', input_type: 'pass_fail', order: 4 },
  { category_type: 'exterior_lighting', subcategory: 'Body & Compartments', name: 'Body Condition', label: 'Body - No New Damage', input_type: 'pass_fail', order: 5 },
  // EMS & Medical
  { category_type: 'ems_medical', subcategory: 'AED / Monitor', name: 'Cardiac Monitor', label: 'Cardiac Monitor - On & Charged', input_type: 'pass_fail', order: 1 },
  { category_type: 'ems_medical', subcategory: 'AED / Monitor', name: 'Monitor Leads', label: 'Monitor Leads & Cables - Present', input_type: 'pass_fail', order: 2 },
  { category_type: 'ems_medical', subcategory: 'AED / Monitor', name: 'AED Pads', label: 'AED Pads - Sealed & In-Date', input_type: 'pass_fail', order: 3 },
  { category_type: 'ems_medical', subcategory: 'Airway', name: 'BVM', label: 'BVM - Present & Assembled', input_type: 'pass_fail', order: 4 },
  { category_type: 'ems_medical', subcategory: 'Airway', name: 'Oxygen Tank', label: 'Main O₂ Tank Level', input_type: 'numeric', unit: 'PSI', order: 5 },
  { category_type: 'ems_medical', subcategory: 'Airway', name: 'Portable O2', label: 'Portable O₂ Level', input_type: 'numeric', unit: 'PSI', order: 6 },
  { category_type: 'ems_medical', subcategory: 'Airway', name: 'Suction Unit', label: 'Suction Unit - Functional', input_type: 'pass_fail', order: 7 },
  { category_type: 'ems_medical', subcategory: 'Airway', name: 'Airway Adjuncts', label: 'Airway Adjuncts (OPAs/NPAs) - Stocked', input_type: 'pass_fail', order: 8 },
  { category_type: 'ems_medical', subcategory: 'Medications & Bags', name: 'Trauma Bag', label: 'Trauma Bag - Stocked & Sealed', input_type: 'pass_fail', order: 9 },
  { category_type: 'ems_medical', subcategory: 'Medications & Bags', name: 'Medication Bag', label: 'Medication Bag - Sealed & In-Date', input_type: 'pass_fail', order: 10 },
  { category_type: 'ems_medical', subcategory: 'Medications & Bags', name: 'IV Supplies', label: 'IV Supplies - Stocked', input_type: 'pass_fail', order: 11 },
  { category_type: 'ems_medical', subcategory: 'Stretcher & Immobilization', name: 'Stretcher', label: 'Stretcher - Locked In & Functional', input_type: 'pass_fail', order: 12 },
  { category_type: 'ems_medical', subcategory: 'Stretcher & Immobilization', name: 'Backboards', label: 'Long Backboards - Present', input_type: 'pass_fail', order: 13 },
  { category_type: 'ems_medical', subcategory: 'Stretcher & Immobilization', name: 'Cervical Collars', label: 'Cervical Collars - Full Set', input_type: 'pass_fail', order: 14 },
  { category_type: 'ems_medical', subcategory: 'Stretcher & Immobilization', name: 'KED', label: 'KED / Vest Extrication Device', input_type: 'pass_fail', order: 15 },
  // SCBA (for combo units)
  { category_type: 'scba_safety', subcategory: 'SCBA Units', name: 'SCBA', label: 'SCBA Units - Present & Cylinders Full', input_type: 'pass_fail', order: 1 },
  { category_type: 'scba_safety', subcategory: 'Personal Protective Equipment', name: 'PPE', label: 'Turnout Gear & PPE - Present', input_type: 'pass_fail', order: 2 },
  // Communications
  { category_type: 'communications', subcategory: 'Radios', name: 'Portable Radios', label: 'Portable Radios - Charged', input_type: 'pass_fail', order: 1 },
  { category_type: 'communications', subcategory: 'Radios', name: 'Mobile Radio', label: 'Mobile Radio - Functional', input_type: 'pass_fail', order: 2 },
  { category_type: 'communications', subcategory: 'Radios', name: 'MDT', label: 'MDT / CAD Terminal - Functional', input_type: 'pass_fail', order: 3 },
];

export const APPARATUS_TEMPLATES = {
  Engine: ENGINE_TEMPLATE,
  Medic: MEDIC_TEMPLATE,
  Ambulance: MEDIC_TEMPLATE,
  Ladder: ENGINE_TEMPLATE, // Ladder uses engine base + aerial which can be added
  Truck: ENGINE_TEMPLATE,
  Tanker: ENGINE_TEMPLATE,
  Rescue: ENGINE_TEMPLATE,
  Brush: ENGINE_TEMPLATE,
};