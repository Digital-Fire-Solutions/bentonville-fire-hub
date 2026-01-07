import { createClientFromRequest } from 'npm:@base44/sdk@0.8.6';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const apiKey = Deno.env.get('ACCUWEATHER_API_KEY');
    if (!apiKey) {
      return Response.json({ error: 'API key not configured' }, { status: 500 });
    }

    // Bentonville, AR location key
    const locationKey = '331850';

    // Fetch 12-hour forecast from AccuWeather
    const response = await fetch(
      `http://dataservice.accuweather.com/forecasts/v1/hourly/12hour/${locationKey}?apikey=${apiKey}&details=true&metric=false`
    );

    if (!response.ok) {
      return Response.json({ error: 'Failed to fetch weather data' }, { status: response.status });
    }

    const data = await response.json();

    // Transform the data to include only what we need
    const hourlyForecast = data.map(hour => ({
      time: hour.DateTime,
      temperature: Math.round(hour.Temperature.Value),
      rain_probability: hour.PrecipitationProbability || 0,
      wind_speed: Math.round(hour.Wind.Speed.Value),
      wind_gust_speed: Math.round(hour.WindGust.Speed.Value),
      wind_direction: hour.Wind.Direction.English,
      icon_phrase: hour.IconPhrase
    }));

    return Response.json({ forecast: hourlyForecast });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});