import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    
    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { scenarioType, details } = await req.json();

    if (!scenarioType) {
      return Response.json({ error: 'scenarioType is required' }, { status: 400 });
    }

    let scenario;

    if (scenarioType === 'ems') {
      // Generate EMS scenario with full patient assessment
      const emsPrompt = `Generate a realistic EMS training scenario with the following requirements:
      
Difficulty: ${details.difficulty}
Location: ${details.location || 'Random appropriate location'}
Age Range: ${details.ageRange || 'Random adult'}
Complications: ${details.complications || 'Random'}
Additional Requests: ${details.specificRequests || 'None'}

Create a comprehensive medical emergency scenario that includes:
1. A detailed scene overview
2. Complete patient information (age, gender, weight, chief complaint)
3. Full SAMPLE history (Symptoms, Allergies, Medications, Past medical history, Last oral intake, Events leading)
4. Complete OPQRST assessment (Onset, Provocation, Quality, Region/Radiation, Severity, Time)
5. Full set of initial vital signs (BP, HR, RR, SpO2, Temp, Blood Glucose)
6. At least 3 different treatment pathways with realistic outcomes based on provider decisions

Make it realistic, educational, and appropriate for the difficulty level specified.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: emsPrompt,
        response_json_schema: {
          type: "object",
          properties: {
            sceneOverview: { type: "string" },
            patient: {
              type: "object",
              properties: {
                age: { type: "string" },
                gender: { type: "string" },
                weight: { type: "string" },
                chiefComplaint: { type: "string" }
              }
            },
            sample: {
              type: "object",
              properties: {
                symptoms: { type: "string" },
                allergies: { type: "string" },
                medications: { type: "string" },
                pastHistory: { type: "string" },
                lastOralIntake: { type: "string" },
                events: { type: "string" }
              }
            },
            opqrst: {
              type: "object",
              properties: {
                onset: { type: "string" },
                provocation: { type: "string" },
                quality: { type: "string" },
                region: { type: "string" },
                severity: { type: "string" },
                time: { type: "string" }
              }
            },
            vitals: {
              type: "object",
              properties: {
                bloodPressure: { type: "string" },
                heartRate: { type: "string" },
                respiratoryRate: { type: "string" },
                spo2: { type: "string" },
                temperature: { type: "string" },
                bloodGlucose: { type: "string" }
              }
            },
            outcomes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  pathway: { type: "string" },
                  actions: { type: "string" },
                  result: { type: "string" }
                }
              }
            }
          }
        }
      });

      scenario = response;

    } else if (scenarioType === 'fire') {
      // Generate Fire scenario with story and building image
      const firePrompt = `Generate a realistic fire training scenario with the following requirements:

Difficulty: ${details.difficulty}
Location: ${details.location || 'Random structure'}
Additional Requests: ${details.specificRequests || 'None'}

Create a compelling fire scenario written as a narrative story that includes:
1. Initial dispatch information
2. A detailed story with multiple paragraphs describing the scene as crews arrive
3. Current weather conditions and how they affect the fire
4. Detailed building description (type, size, construction, occupancy)
5. Multiple victims with specific locations and conditions
6. Evolving/changing conditions throughout the incident (at least 4 time-stamped changes)

Write the story section with clear, factual descriptions of the situation. Focus on tactical information and conditions without embellishment.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: firePrompt,
        response_json_schema: {
          type: "object",
          properties: {
            dispatch: { type: "string" },
            story: { type: "string" },
            weather: { type: "string" },
            buildingDetails: { type: "string" },
            victims: {
              type: "array",
              items: { type: "string" }
            },
            changingConditions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  event: { type: "string" }
                }
              }
            }
          }
        }
      });

      // Generate building image
      const imagePrompt = `A straightforward daytime view of ${response.buildingDetails}. ${response.weather}. Clear, well-lit photo showing the structure from street level. Documentary style for training materials.`;
      
      const imageResponse = await base44.integrations.Core.GenerateImage({
        prompt: imagePrompt
      });

      scenario = {
        ...response,
        buildingImage: imageResponse.url
      };

    } else if (scenarioType === 'rescue') {
      // Generate Rescue scenario
      const rescuePrompt = `Generate a realistic technical rescue training scenario with the following requirements:

Difficulty: ${details.difficulty}
Location: ${details.location || 'Random appropriate location'}
Additional Requests: ${details.specificRequests || 'None'}

Create a compelling rescue scenario (swift water, high angle, auto extrication, etc.) written as a narrative story that includes:
1. Initial dispatch information
2. Type of rescue (swift water, high angle, confined space, vehicle extrication, etc.)
3. Brief description of the rescue type
4. A detailed story with multiple paragraphs describing the scene
5. Environmental/weather conditions
6. Specific hazards present
7. Multiple victims/patients with conditions
8. Evolving situation (at least 4 time-stamped changes)
9. Required resources and equipment

Write the story section with clear, factual descriptions. Focus on tactical information and conditions without embellishment.`;

      const response = await base44.integrations.Core.InvokeLLM({
        prompt: rescuePrompt,
        response_json_schema: {
          type: "object",
          properties: {
            dispatch: { type: "string" },
            rescueType: { type: "string" },
            typeDescription: { type: "string" },
            story: { type: "string" },
            environment: { type: "string" },
            hazards: {
              type: "array",
              items: { type: "string" }
            },
            victims: {
              type: "array",
              items: { type: "string" }
            },
            evolvingConditions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "string" },
                  event: { type: "string" }
                }
              }
            },
            resources: {
              type: "array",
              items: { type: "string" }
            }
          }
        }
      });

      // Generate rescue scene image
      const imagePrompt = `A straightforward daytime view of a ${response.rescueType} rescue operation. ${response.environment}. Clear, well-lit photo showing the scene. Documentary style for training materials.`;
      
      const imageResponse = await base44.integrations.Core.GenerateImage({
        prompt: imagePrompt
      });

      scenario = {
        ...response,
        sceneImage: imageResponse.url
      };
    }

    return Response.json(scenario);

  } catch (error) {
    console.error('Error generating scenario:', error);
    return Response.json({ 
      error: error.message 
    }, { status: 500 });
  }
});