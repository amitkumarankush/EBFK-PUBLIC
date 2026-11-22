/**
 * EBFK-PUBLIC — Standalone Opinion Platform Script
 * Full interactive client-side data service, tabs, voting, commenting,
 * bookmarking, search & filtering, and responsive interactions.
 */

(function () {
  'use strict';

  // Storage Keys
  const STORAGE_KEYS = {
    OPINIONS: 'ebfk-public:opinions',
    POLLS: 'ebfk-public:opinion-polls',
    SUPPORTS: 'ebfk-public:opinion-supports',
    SAVED: 'ebfk-public:opinion-saved',
    VOTES: 'ebfk-public:opinion-votes',
    REPORTS: 'ebfk-public:opinion-reports',
    MY_OPINIONS: 'ebfk-public:my-opinions'
  };

  // Initial Seed Data (Community Opinions)
  const SEED_OPINIONS = [
    {
      id: 'op-1',
      title: 'Solar Lighting and Dedicated Pedestrian Walkways along Ganga Path Promenade',
      description: 'The newly developed Ganga Path in Patna is becoming a primary attraction for families and morning walkers. However, there are stretches without solar streetlights and segregated walking tracks, leading to conflicts between fast two-wheelers and pedestrians. Installing smart solar lights with motion dimming will make it safer, cleaner, and eco-friendly.',
      category: 'Parks & Environment',
      location: 'Patna, Bihar',
      author: 'Vikramaditya Sharma',
      authorAvatar: '',
      createdAt: Date.now() - 3600000 * 3, // 3 hours ago
      tags: ['SolarLighting', 'PedestrianSafety', 'GreenParks', 'PatnaRiverfront'],
      image: 'assets/images/landscape.jpg',
      supports: 64,
      comments: [
        {
          id: 'c-1',
          author: 'Priya N.',
          createdAt: Date.now() - 3600000 * 2,
          text: 'Totally agree! Especially near the Digha entry ramp, evenings get very crowded and lighting is critical for women and seniors.',
          replies: [
            {
              id: 'r-1',
              author: 'Vikramaditya Sharma',
              createdAt: Date.now() - 3600000 * 1,
              text: 'Thanks Priya! We should also propose speed-calming rumble strips near the crossings.'
            }
          ]
        },
        {
          id: 'c-2',
          author: 'Anand Kumar',
          createdAt: Date.now() - 3600000 * 1.5,
          text: 'Solar lighting would also cut down municipal electricity costs by a huge margin.',
          replies: []
        }
      ]
    },
    {
      id: 'op-2',
      title: 'Automated Water Quality Monitoring Sensors in Ward Municipal Supply Lines',
      description: 'During monsoon seasons, pipeline leakages often lead to mixing of drainage water with drinking water lines before complaints are noticed. Installing IoT-based turbidity and chlorine sensors at overhead distribution reservoirs can alert ward engineers instantly before contaminated water reaches household taps.',
      category: 'Water & Drainage',
      location: 'Patna, Bihar',
      author: 'Dr. Sunita Sen',
      authorAvatar: '',
      createdAt: Date.now() - 3600000 * 7, // 7 hours ago
      tags: ['CleanWater', 'PublicHealth', 'WaterSensors', 'SmartCity'],
      image: '',
      supports: 52,
      comments: [
        {
          id: 'c-3',
          author: 'Ravi Prakash',
          createdAt: Date.now() - 3600000 * 4,
          text: 'This is an urgent need. Prevention is 100 times better than dealing with water-borne epidemics.',
          replies: []
        }
      ]
    },
    {
      id: 'op-3',
      title: 'Segregated Bicycle Corridors on Bailey Road and Boring Canal Road',
      description: 'With heavy traffic congestion in central commercial areas, students and young professionals want to cycle to colleges and offices, but face severe collision risks. A dedicated 2-meter green-painted cycle track with plastic bollards can reduce vehicular emissions and encourage non-motorized transport.',
      category: 'Roads & Transport',
      location: 'Patna, Bihar',
      author: 'Sameer Verma',
      authorAvatar: '',
      createdAt: Date.now() - 3600000 * 22, // 22 hours ago
      tags: ['PedestrianSafety', 'CleanAir', 'CyclingTrack', 'EcoTransport'],
      image: '',
      supports: 41,
      comments: [
        {
          id: 'c-4',
          author: 'Neha Jha',
          createdAt: Date.now() - 3600000 * 12,
          text: 'Boring Canal Road already has space on the canal flank that can be repurposed nicely for cycles and joggers.',
          replies: []
        }
      ]
    },
    {
      id: 'op-4',
      title: 'Night-Time Organic Waste Pickup for Wholesale Vegetable & Fruit Mandis',
      description: 'Market yards generate immense organic waste that sits in open heat throughout the daytime, causing foul odor and clogging surface drains. Shifting wet-waste pickup to 10:00 PM – 4:00 AM with direct transport to bio-methanation and composting plants will keep city centers clean during shopping hours.',
      category: 'Cleanliness & Waste',
      location: 'Patna, Bihar',
      author: 'Rajesh Agrawal',
      authorAvatar: '',
      createdAt: Date.now() - 3600000 * 30, // 1 day ago
      tags: ['ZeroWaste', 'NightCleaning', 'Composting', 'MarketSanitation'],
      image: '',
      supports: 35,
      comments: []
    },
    {
      id: 'op-5',
      title: 'Free Preventive Health Screening and Cleanliness Camps in Slum Clusters',
      description: 'Organizing bi-weekly mobile medical vans offering basic diagnostic screenings (blood pressure, diabetes, respiratory checks) alongside vector-borne disease spraying will uplift public health resilience in high-density urban settlements.',
      category: 'Healthcare',
      location: 'Patna, Bihar',
      author: 'Kavita Roy',
      authorAvatar: '',
      createdAt: Date.now() - 3600000 * 48, // 2 days ago
      tags: ['PublicHealth', 'HealthcareAccess', 'VectorControl'],
      image: '',
      supports: 29,
      comments: []
    }
  ];

  // Initial Seed Data (Community Polls)
  const SEED_POLLS = [
    {
      id: 'poll-1',
      question: 'Should plastic carry bags below 120 microns face spot fines for retailers and street vendors?',
      description: 'Single-use plastic remnants continue to choke local sewers and water drainage channels during heavy rains.',
      category: 'Cleanliness & Waste',
      location: 'Patna, Bihar',
      author: 'Civic Environmental Action',
      createdAt: Date.now() - 3600000 * 24,
      expiresAt: Date.now() + 3600000 * 24 * 5, // 5 days left
      options: [
        { text: 'Yes, strict spot fines and seizure', votes: 142 },
        { text: 'Yes, but give vendors alternative bio-degradable bags first', votes: 89 },
        { text: 'No, focus only on manufacturers, not small vendors', votes: 24 },
        { text: 'Undecided / Need awareness drive', votes: 11 }
      ]
    },
    {
      id: 'poll-2',
      question: 'Which civic improvement should receive priority in the 2026-2027 Ward Development Budget?',
      description: 'Help prioritize where municipal discretionary infrastructure funds should be invested first.',
      category: 'Infrastructure',
      location: 'Patna, Bihar',
      author: 'Citizen Budget Collective',
      createdAt: Date.now() - 3600000 * 48,
      expiresAt: Date.now() + 3600000 * 24 * 9, // 9 days left
      options: [
        { text: 'Underground Stormwater Drainage & Desilting', votes: 198 },
        { text: 'Road Resurfacing & Pothole Elimination', votes: 165 },
        { text: 'LED Streetlighting & Dark-Spot Elimination', votes: 94 },
        { text: 'Neighborhood Public Parks & Tree Planting', votes: 78 }
      ]
    },
    {
      id: 'poll-3',
      question: 'Should the outer circle around Gandhi Maidan be designated a vehicle-free walking zone on Sunday mornings?',
      description: 'From 5:00 AM to 9:00 AM on Sundays to facilitate citizen fitness, yoga, running, and senior walks.',
      category: 'Parks & Environment',
      location: 'Patna, Bihar',
      author: 'Patna Green Walkers',
      createdAt: Date.now() - 3600000 * 72,
      expiresAt: Date.now() + 3600000 * 24 * 3, // 3 days left
      options: [
        { text: 'Yes, strongly support Sunday car-free mornings', votes: 215 },
        { text: 'Yes, but keep one lane open for emergency vehicles', votes: 64 },
        { text: 'No, it will disrupt transit traffic too much', votes: 18 }
      ]
    }
  ];

  // Top 10 Trending / Popular Civic Issues by City (Strict City Filtering)
  const CITY_TRENDING_ISSUES = {
    patna: [
      {
        id: 'issue-patna-1',
        title: 'Water-filled pothole near the crossing',
        category: 'Roads & Transport',
        location: 'Gandhi Maidan, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/explore-road-wide.jpg',
        tags: ['Pothole', 'RoadSafety', 'GandhiMaidan']
      },
      {
        id: 'issue-patna-2',
        title: 'Water spilling over the footpath from municipal pipeline',
        category: 'Water & Drainage',
        location: 'Maurya Lok Complex, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['PipelineLeak', 'WaterWastage', 'MauryaLok']
      },
      {
        id: 'issue-patna-3',
        title: 'Streetlights out near the bus stop',
        category: 'Infrastructure',
        location: 'Patna Junction, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['StreetlightOut', 'PublicSafety', 'PatnaJunction']
      },
      {
        id: 'issue-patna-4',
        title: 'Overflowing bins and uncollected garbage near market',
        category: 'Cleanliness & Waste',
        location: 'Patna Market, Ashok Rajpath, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['WasteManagement', 'CleanCity', 'AshokRajpath']
      },
      {
        id: 'issue-patna-5',
        title: 'Fallen branch blocking pedestrian walkway in park',
        category: 'Parks & Environment',
        location: 'Eco Park, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['EcoPark', 'PedestrianSafety', 'TreeMaintenance']
      },
      {
        id: 'issue-patna-6',
        title: 'Faded pedestrian zebra crossing on main corridor',
        category: 'Roads & Transport',
        location: 'Patna Museum, Bailey Road, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['BaileyRoad', 'ZebraCrossing', 'PedestrianSafety']
      },
      {
        id: 'issue-patna-7',
        title: 'Solar Lighting and Dedicated Pedestrian Walkways along Ganga Path Promenade',
        category: 'Parks & Environment',
        location: 'Ganga Path Promenade, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['SolarLighting', 'GangaPath', 'RiverfrontSafety']
      },
      {
        id: 'issue-patna-8',
        title: 'Automated Water Quality Monitoring Sensors in Ward Municipal Supply Lines',
        category: 'Water & Drainage',
        location: 'Kankarbagh, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['WaterQuality', 'Drainage', 'SmartPatna']
      },
      {
        id: 'issue-patna-9',
        title: 'Segregated Bicycle Corridors on Bailey Road and Boring Canal Road',
        category: 'Roads & Transport',
        location: 'Boring Canal Road, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['BicycleTrack', 'EcoTransport', 'BoringRoad']
      },
      {
        id: 'issue-patna-10',
        title: 'Drainage Desilting and Stormwater Pumping at Low-Lying Sectors',
        category: 'Water & Drainage',
        location: 'Rajendra Nagar, Patna, Bihar',
        city: 'Patna',
        state: 'Bihar',
        image: 'assets/images/landscape.jpg',
        tags: ['MonsoonPrep', 'DrainageDesilting', 'Waterlogging']
      }
    ],
    ujjain: [
      {
        id: 'issue-ujjain-1',
        title: 'Crowd management & sanitation along Mahakal Lok corridor',
        category: 'Cleanliness & Waste',
        location: 'Mahakal Lok Corridor, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['MahakalLok', 'Sanitation', 'CleanUjjain']
      },
      {
        id: 'issue-ujjain-2',
        title: 'Shipra river water quality and ghat cleanliness maintenance',
        category: 'Water & Drainage',
        location: 'Ramghat, Shipra River, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['ShipraRiver', 'RiverCleanliness', 'Ramghat']
      },
      {
        id: 'issue-ujjain-3',
        title: 'Traffic bottleneck and lane discipline near Freeganj Overbridge',
        category: 'Roads & Transport',
        location: 'Freeganj Bridge, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['Freeganj', 'TrafficManagement', 'RoadSafety']
      },
      {
        id: 'issue-ujjain-4',
        title: 'Potholes and broken asphalt on Dewas Road commercial stretch',
        category: 'Roads & Transport',
        location: 'Dewas Road, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['DewasRoad', 'Potholes', 'RoadRepair']
      },
      {
        id: 'issue-ujjain-5',
        title: 'Solid waste segregation and bin overflow near Tower Chowk',
        category: 'Cleanliness & Waste',
        location: 'Tower Chowk, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['TowerChowk', 'WasteSegregation', 'SmartCity']
      },
      {
        id: 'issue-ujjain-6',
        title: 'Streetlights maintenance along Outer Ring Road',
        category: 'Infrastructure',
        location: 'Ring Road, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['RingRoad', 'Streetlights', 'NightSafety']
      },
      {
        id: 'issue-ujjain-7',
        title: 'Drinking water supply pipeline leakage in Rishi Nagar',
        category: 'Water & Drainage',
        location: 'Rishi Nagar, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['RishiNagar', 'WaterSupply', 'PipeRepair']
      },
      {
        id: 'issue-ujjain-8',
        title: 'Heritage signage and pedestrian walkways near Vedh Shala',
        category: 'Parks & Environment',
        location: 'Vedh Shala (Observatory), Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['HeritageWalk', 'VedhShala', 'Tourism']
      },
      {
        id: 'issue-ujjain-9',
        title: 'Green belt tree plantation and park development along Kshipra banks',
        category: 'Parks & Environment',
        location: 'Triveni Ghat, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['GreenUjjain', 'TreePlantation', 'EcoParks']
      },
      {
        id: 'issue-ujjain-10',
        title: 'Electric city bus frequency to Ujjain Junction railway station',
        category: 'Roads & Transport',
        location: 'Railway Station Area, Ujjain, Madhya Pradesh',
        city: 'Ujjain',
        state: 'Madhya Pradesh',
        image: 'assets/images/landscape.jpg',
        tags: ['EVBuses', 'StationConnectivity', 'PublicTransit']
      }
    ],
    delhi: [
      {
        id: 'issue-delhi-1',
        title: 'Winter smog mitigation and mechanical street sweeping in Anand Vihar',
        category: 'Parks & Environment',
        location: 'Anand Vihar, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['AirQuality', 'SmogMitigation', 'CleanAir']
      },
      {
        id: 'issue-delhi-2',
        title: 'Underpass stormwater drainage desilting near Minto Bridge',
        category: 'Water & Drainage',
        location: 'Minto Road, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['MintoBridge', 'Drainage', 'MonsoonPreparedness']
      },
      {
        id: 'issue-delhi-3',
        title: 'Legacy waste bioremediation and odor control at Ghazipur landfill',
        category: 'Cleanliness & Waste',
        location: 'Ghazipur, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['Ghazipur', 'LandfillClearance', 'ZeroWaste']
      },
      {
        id: 'issue-delhi-4',
        title: 'Last-mile feeder electric buses for Delhi Metro stations',
        category: 'Roads & Transport',
        location: 'Outer Ring Road, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['DelhiMetro', 'FeederBuses', 'GreenTransit']
      },
      {
        id: 'issue-delhi-5',
        title: 'Pothole repair and resurfacing of Ring Road near Lajpat Nagar',
        category: 'Roads & Transport',
        location: 'Lajpat Nagar, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['RingRoad', 'Potholes', 'RoadSafety']
      },
      {
        id: 'issue-delhi-6',
        title: 'Mandatory rooftop rainwater harvesting audits for housing societies',
        category: 'Water & Drainage',
        location: 'South Delhi, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['RainwaterHarvesting', 'WaterConservation', 'SouthDelhi']
      },
      {
        id: 'issue-delhi-7',
        title: 'Yamuna riverfront ecological revival and STP monitoring',
        category: 'Parks & Environment',
        location: 'Yamuna Bank, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['YamunaRevival', 'EcoRivers', 'CleanWater']
      },
      {
        id: 'issue-delhi-8',
        title: 'Solar rooftop net-metering incentives for residential areas',
        category: 'Infrastructure',
        location: 'Dwarka, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['SolarPower', 'CleanEnergy', 'Dwarka']
      },
      {
        id: 'issue-delhi-9',
        title: 'Dedicated protected cycle corridors connecting Connaught Place',
        category: 'Roads & Transport',
        location: 'Central Delhi, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['CycleCorridor', 'ConnaughtPlace', 'EcoCommute']
      },
      {
        id: 'issue-delhi-10',
        title: 'Smart LED street lighting & emergency panic pillars for women safety',
        category: 'Public Safety',
        location: 'North Delhi, Delhi',
        city: 'Delhi',
        state: 'Delhi',
        image: 'assets/images/landscape.jpg',
        tags: ['WomenSafety', 'SmartLighting', 'PublicSafety']
      }
    ]
  };

  function generateCityIssues(cityName, stateName) {
    const templates = [
      { title: `Main Commercial Market Waste Segregation & Rapid Pickup in ${cityName}`, cat: 'Cleanliness & Waste', tags: ['WasteSegregation', 'CleanCity'] },
      { title: `Pothole Resurfacing and Road Quality Checks along ${cityName} Central Arteries`, cat: 'Roads & Transport', tags: ['RoadSafety', 'Potholes'] },
      { title: `Municipal Drinking Water Pipeline Inspection & Leakage Mitigation in ${cityName}`, cat: 'Water & Drainage', tags: ['WaterSupply', 'CleanWater'] },
      { title: `Smart Solar Streetlighting on High-Pedestrian Stretches of ${cityName}`, cat: 'Infrastructure', tags: ['SolarLighting', 'Streetlights'] },
      { title: `Neighborhood Park Rejuvenation & Native Tree Plantation in ${cityName}`, cat: 'Parks & Environment', tags: ['GreenParks', 'TreePlantation'] },
      { title: `Monsoon Stormwater Drainage Desilting in Low-Lying Sectors of ${cityName}`, cat: 'Water & Drainage', tags: ['Drainage', 'MonsoonPrep'] },
      { title: `Electric Feeder Bus Connectivity to Main Bus Terminus & Railway Station in ${cityName}`, cat: 'Roads & Transport', tags: ['PublicTransit', 'EVBuses'] },
      { title: `Safe Zebra Crossings and Speed-Calming Rumbler Strips near Schools in ${cityName}`, cat: 'Roads & Transport', tags: ['SchoolSafety', 'PedestrianSafety'] },
      { title: `Air Quality Sensors and Dust Suppression Mist Cannons in ${cityName}`, cat: 'Parks & Environment', tags: ['CleanAir', 'AirQuality'] },
      { title: `Public Health Center Diagnostic Upgrades & Cleanliness Audits in ${cityName}`, cat: 'Healthcare', tags: ['PublicHealth', 'HealthcareAccess'] }
    ];

    return templates.map((tmpl, idx) => ({
      id: `issue-${cityName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${idx + 1}`,
      title: tmpl.title,
      category: tmpl.cat,
      location: `Central ${cityName}, ${stateName || 'India'}`,
      city: cityName,
      state: stateName || 'India',
      image: 'assets/images/landscape.jpg',
      tags: [...tmpl.tags, cityName.replace(/\s+/g, '')]
    }));
  }

  function getCityTrendingIssues(cityName, stateName) {
    const norm = (cityName || 'Patna').trim().toLowerCase();
    if (CITY_TRENDING_ISSUES[norm]) {
      return CITY_TRENDING_ISSUES[norm];
    }
    for (const [key, issues] of Object.entries(CITY_TRENDING_ISSUES)) {
      if (norm.includes(key) || key.includes(norm)) {
        return issues;
      }
    }
    return generateCityIssues(cityName || 'Patna', stateName || 'Bihar');
  }

  function getUserCommunityCity() {
    const user = getCurrentUser();
    if (user && user.city && user.city.trim()) {
      return user.city.trim();
    }
    return 'Patna';
  }

  function getUserCommunityState() {
    const user = getCurrentUser();
    if (user && user.state && user.state.trim()) {
      return user.state.trim();
    }
    return 'Bihar';
  }

  // Data Service
  class OpinionDataService {
    constructor() {
      this.initData();
    }

    initData() {
      if (!localStorage.getItem(STORAGE_KEYS.OPINIONS)) {
        localStorage.setItem(STORAGE_KEYS.OPINIONS, JSON.stringify(SEED_OPINIONS));
      }
      if (!localStorage.getItem(STORAGE_KEYS.POLLS)) {
        localStorage.setItem(STORAGE_KEYS.POLLS, JSON.stringify(SEED_POLLS));
      }
      if (!localStorage.getItem(STORAGE_KEYS.SUPPORTS)) {
        localStorage.setItem(STORAGE_KEYS.SUPPORTS, JSON.stringify([]));
      }
      if (!localStorage.getItem(STORAGE_KEYS.SAVED)) {
        localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify([]));
      }
      if (!localStorage.getItem(STORAGE_KEYS.VOTES)) {
        localStorage.setItem(STORAGE_KEYS.VOTES, JSON.stringify({}));
      }
      if (!localStorage.getItem(STORAGE_KEYS.REPORTS)) {
        localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify([]));
      }
    }

    getOpinions() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.OPINIONS)) || [];
      } catch {
        return SEED_OPINIONS;
      }
    }

    saveOpinions(list) {
      try {
        localStorage.setItem(STORAGE_KEYS.OPINIONS, JSON.stringify(list));
      } catch (err) {
        console.error('Failed to save opinions to storage', err);
      }
    }

    getMyOpinionIds() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.MY_OPINIONS)) || [];
      } catch {
        return [];
      }
    }

    addMyOpinionId(id) {
      try {
        const ids = this.getMyOpinionIds();
        if (!ids.includes(id)) {
          ids.push(id);
          localStorage.setItem(STORAGE_KEYS.MY_OPINIONS, JSON.stringify(ids));
        }
      } catch {}
    }

    addOpinion(opinionData) {
      const list = this.getOpinions();
      const newOp = {
        id: 'op-' + Date.now(),
        createdAt: Date.now(),
        supports: 0,
        comments: [],
        ...opinionData
      };
      list.unshift(newOp);
      this.saveOpinions(list);
      this.addMyOpinionId(newOp.id);
      return newOp;
    }

    updateOpinion(id, updatedData) {
      const list = this.getOpinions();
      const index = list.findIndex(o => o.id === id);
      if (index === -1) return null;
      list[index] = {
        ...list[index],
        ...updatedData,
        updatedAt: Date.now()
      };
      this.saveOpinions(list);
      return list[index];
    }

    deleteOpinion(id) {
      let list = this.getOpinions();
      const exists = list.some(o => o.id === id);
      if (!exists) return false;
      list = list.filter(o => o.id !== id);
      this.saveOpinions(list);

      try {
        const supports = this.getSupports().filter(sId => sId !== id);
        localStorage.setItem(STORAGE_KEYS.SUPPORTS, JSON.stringify(supports));
        const saved = this.getSaved().filter(sId => sId !== id);
        localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(saved));
        const myIds = this.getMyOpinionIds().filter(mId => mId !== id);
        localStorage.setItem(STORAGE_KEYS.MY_OPINIONS, JSON.stringify(myIds));
      } catch {}
      return true;
    }

    getSupports() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SUPPORTS)) || [];
      } catch {
        return [];
      }
    }

    toggleSupport(opinionId) {
      const supports = this.getSupports();
      const isSupported = supports.includes(opinionId);
      const opinions = this.getOpinions();
      const op = opinions.find(o => o.id === opinionId);
      if (!op) return { supported: false, count: 0 };

      let nextSupported = false;
      if (isSupported) {
        const nextList = supports.filter(id => id !== opinionId);
        localStorage.setItem(STORAGE_KEYS.SUPPORTS, JSON.stringify(nextList));
        op.supports = Math.max(0, (op.supports || 1) - 1);
        nextSupported = false;
      } else {
        supports.push(opinionId);
        localStorage.setItem(STORAGE_KEYS.SUPPORTS, JSON.stringify(supports));
        op.supports = (op.supports || 0) + 1;
        nextSupported = true;
      }
      this.saveOpinions(opinions);
      return { supported: nextSupported, count: op.supports };
    }

    getSaved() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED)) || [];
      } catch {
        return [];
      }
    }

    toggleSave(opinionId) {
      const saved = this.getSaved();
      const isSaved = saved.includes(opinionId);
      let nextSaved = false;
      if (isSaved) {
        const nextList = saved.filter(id => id !== opinionId);
        localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(nextList));
        nextSaved = false;
      } else {
        saved.push(opinionId);
        localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(saved));
        nextSaved = true;
      }
      return nextSaved;
    }

    addComment(opinionId, text, authorName = 'Citizen Contributor', parentCommentId = null) {
      const opinions = this.getOpinions();
      const op = opinions.find(o => o.id === opinionId);
      if (!op) return null;
      op.comments = op.comments || [];

      if (parentCommentId) {
        const parent = op.comments.find(c => c.id === parentCommentId);
        if (parent) {
          parent.replies = parent.replies || [];
          const reply = {
            id: 'r-' + Date.now(),
            author: authorName,
            createdAt: Date.now(),
            text: text.trim()
          };
          parent.replies.push(reply);
          this.saveOpinions(opinions);
          return { type: 'reply', comment: reply, totalComments: this.countTotalComments(op) };
        }
      }

      const comment = {
        id: 'c-' + Date.now(),
        author: authorName,
        createdAt: Date.now(),
        text: text.trim(),
        replies: []
      };
      op.comments.push(comment);
      this.saveOpinions(opinions);
      return { type: 'comment', comment, totalComments: this.countTotalComments(op) };
    }

    countTotalComments(opinion) {
      let count = opinion.comments ? opinion.comments.length : 0;
      if (opinion.comments) {
        for (const c of opinion.comments) {
          if (c.replies) count += c.replies.length;
        }
      }
      return count;
    }

    getReported() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.REPORTS)) || [];
      } catch {
        return [];
      }
    }

    reportOpinion(opinionId, reason) {
      const reported = this.getReported();
      if (!reported.includes(opinionId)) {
        reported.push(opinionId);
        localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(reported));
        return true;
      }
      return false;
    }

    getPolls() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.POLLS)) || [];
      } catch {
        return SEED_POLLS;
      }
    }

    savePolls(polls) {
      try {
        localStorage.setItem(STORAGE_KEYS.POLLS, JSON.stringify(polls));
      } catch (err) {
        console.error('Failed to save polls', err);
      }
    }

    addPoll(pollData) {
      const polls = this.getPolls();
      const newPoll = {
        id: 'poll-' + Date.now(),
        createdAt: Date.now(),
        ...pollData
      };
      polls.unshift(newPoll);
      this.savePolls(polls);
      return newPoll;
    }

    getUserVotes() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEYS.VOTES)) || {};
      } catch {
        return {};
      }
    }

    votePoll(pollId, optionIndex) {
      const votes = this.getUserVotes();
      if (votes[pollId] !== undefined) return { success: false, message: 'You have already voted in this poll.' };

      const polls = this.getPolls();
      const poll = polls.find(p => p.id === pollId);
      if (!poll || !poll.options[optionIndex]) return { success: false, message: 'Invalid poll or option.' };

      if (poll.expiresAt && Date.now() > poll.expiresAt) {
        return { success: false, message: 'This poll has closed.' };
      }

      poll.options[optionIndex].votes = (poll.options[optionIndex].votes || 0) + 1;
      votes[pollId] = optionIndex;
      localStorage.setItem(STORAGE_KEYS.VOTES, JSON.stringify(votes));
      this.savePolls(polls);
      return { success: true, poll, userChoice: optionIndex };
    }

    getStats() {
      const opinions = this.getOpinions();
      const polls = this.getPolls();
      const totalOpinions = opinions.length;
      let activeDiscussions = 0;
      let totalSupports = 0;

      for (const op of opinions) {
        totalSupports += (op.supports || 0);
        if (op.comments && op.comments.length > 0) activeDiscussions++;
      }

      const activePolls = polls.filter(p => !p.expiresAt || p.expiresAt > Date.now()).length;
      return { totalOpinions, activeDiscussions, totalSupports, activePolls };
    }

    calculateTrendingScore(opinion) {
      const supports = opinion.supports || 0;
      const comments = this.countTotalComments(opinion);
      const hoursAgo = Math.max(0, (Date.now() - opinion.createdAt) / 3600000);
      return (supports * 3) + (comments * 2.5) + Math.max(0, 15 - hoursAgo * 0.3);
    }
  }

  // Current User Helpers
  function getCurrentUser() {
    try {
      const sessionEmail = sessionStorage.getItem('ebfk-public:signed-in-email');
      const preview = sessionStorage.getItem('ebfk-public:preview-profile');
      if (preview) {
        const parsed = JSON.parse(preview);
        return { name: parsed.name || 'Demo Profile', email: 'preview@ebfk.org', city: 'Patna', state: 'Bihar', photo: parsed.photo };
      }
      if (sessionEmail) {
        const account = JSON.parse(localStorage.getItem('ebfk-public:account:' + sessionEmail));
        if (account) {
          return { name: account.name || 'Citizen User', email: sessionEmail, city: account.city || 'Patna', state: account.state || 'Bihar', photo: account.photo };
        }
      }
    } catch {
      // Fallback
    }
    return null;
  }

  // Format relative time helper
  function formatTimeAgo(timestamp) {
    const elapsedSeconds = Math.floor((Date.now() - timestamp) / 1000);
    if (elapsedSeconds < 60) return 'Just now';
    const minutes = Math.floor(elapsedSeconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  }

  // Toast Notification
  function showToast(message) {
    let toast = document.querySelector('#opinion-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'opinion-toast';
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2800);
  }

  // Main UI Controller
  document.addEventListener('DOMContentLoaded', () => {
    const service = new OpinionDataService();

    // DOM Elements
    const statTotalOpinions = document.querySelector('#stat-total-opinions');
    const statActiveDiscussions = document.querySelector('#stat-active-discussions');
    const statTotalSupports = document.querySelector('#stat-total-supports');

    const tabButtons = document.querySelectorAll('.opinion-tab');
    const feedContainer = document.querySelector('#opinion-feed-container');
    const emptyState = document.querySelector('#opinion-empty-state');

    const searchInput = document.querySelector('#opinion-search-input');
    const searchClear = document.querySelector('#opinion-search-clear');
    const categoryFilter = document.querySelector('#opinion-category-filter');
    const locationFilter = document.querySelector('#opinion-location-filter');
    const sortFilter = document.querySelector('#opinion-sort-filter');

    const openShareBtn = document.querySelector('#open-share-opinion-btn');
    const composerDialog = document.querySelector('#opinion-composer-dialog');
    const opinionForm = document.querySelector('#opinion-form');
    const composerStatus = document.querySelector('#composer-status');
    const opinionIssueSelect = document.querySelector('#opinion-issue-select');
    const selectedIssuePreview = document.querySelector('#selected-issue-preview');
    const previewCategory = document.querySelector('#preview-category');
    const previewLocation = document.querySelector('#preview-location');
    const previewMediaRow = document.querySelector('#preview-media-row');
    const previewMediaImg = document.querySelector('#preview-media-img');
    const currentUserCityBadge = document.querySelector('#current-user-city-badge');
    const composerCityIndicator = document.querySelector('#composer-city-indicator');
    const cityDropdownLabel = document.querySelector('#city-dropdown-label');
    const opinionDescInput = document.querySelector('#opinion-desc-input');
    const descCounter = document.querySelector('#desc-char-count');
    const presetTags = document.querySelectorAll('.tag-btn');
    const customTagsInput = document.querySelector('#opinion-tags-input');

    const heroCtaBtn = document.querySelector('#hero-share-cta');
    const reportDialog = document.querySelector('#opinion-report-dialog');
    const reportForm = document.querySelector('#opinion-report-form');
    let reportingOpinionId = null;

    const editDialog = document.querySelector('#opinion-edit-dialog');
    const editForm = document.querySelector('#opinion-edit-form');
    const editOpinionId = document.querySelector('#edit-opinion-id');
    const editTitleInput = document.querySelector('#edit-title-input');
    const editTitleCounter = document.querySelector('#edit-title-counter');
    const editDescInput = document.querySelector('#edit-desc-input');
    const editDescCounter = document.querySelector('#edit-desc-counter');
    const editCategorySelect = document.querySelector('#edit-category-select');
    const editLocationInput = document.querySelector('#edit-location-input');
    const editTagsInput = document.querySelector('#edit-tags-input');
    const editImagePreviewWrapper = document.querySelector('#edit-image-preview-wrapper');
    const editImagePreviewImg = document.querySelector('#edit-image-preview-img');
    const editImageUploadZone = document.querySelector('#edit-image-upload-zone');
    const editImageFileInput = document.querySelector('#edit-image-file-input');
    const editImageRemoveBtn = document.querySelector('#edit-image-remove-btn');
    let currentEditingImageBase64 = '';

    let currentTab = 'feed';
    const currentCityIssuesMap = new Map();
    let selectedCityIssue = null;
    const expandedOpinions = new Set();

    // Load & Render Top 10 City Issues into Dropdown (Strict City Filter)
    let cityTopicsRequest = 0;
    async function loadAndRenderCityIssues() {
      const city = getUserCommunityCity();
      const state = getUserCommunityState();
      const version = ++cityTopicsRequest;
      let issues = getCityTrendingIssues(city, state);
      if (/^https?:$/.test(location.protocol)) {
        try {
          const response = await fetch('/api/city-topics?' + new URLSearchParams({city,state}));
          if (!response.ok) throw new Error('Unavailable');
          const reports = await response.json();
          if (reports.length) issues = reports.map(report => {
            const images = (report.evidence || []).filter(file => file.type?.startsWith('image/') && /^\/api\/media\/\d+$/.test(file.url)).map(file => file.url);
            return {
              id:'report-'+report.id, title:report.title, category:report.category,
              location:[report.location,report.city,report.state].filter(Boolean).join(', '),
              image:images[0] || '', images, reportId:report.id
            };
          });
        } catch {}
      }
      if (version !== cityTopicsRequest) return;

      if (currentUserCityBadge) currentUserCityBadge.textContent = `📍 ${city}, ${state}`;
      if (composerCityIndicator) composerCityIndicator.textContent = `${city} issues`;
      if (cityDropdownLabel) cityDropdownLabel.textContent = city;

      // Update location filter options dynamically
      const cityFilterOpt = locationFilter?.querySelector('option[value="city"]');
      if (cityFilterOpt) cityFilterOpt.textContent = `My City (${city})`;
      const stateFilterOpt = locationFilter?.querySelector('option[value="state"]');
      if (stateFilterOpt) stateFilterOpt.textContent = `My State (${state})`;

      currentCityIssuesMap.clear();
      for (const iss of issues) {
        currentCityIssuesMap.set(iss.id, iss);
      }

      if (opinionIssueSelect) {
        opinionIssueSelect.innerHTML = `
          <option value="">-- Select a Trending Issue in ${escapeHtml(city)} (Top 10) --</option>
          ${issues.map((iss, idx) => `
            <option value="${escapeAttr(iss.id)}">${idx + 1}. ${escapeHtml(iss.title)}</option>
          `).join('')}
        `;

        if (window.syncCustomDropdown) {
          window.syncCustomDropdown(opinionIssueSelect);
        }
      }

      // Reset selection preview
      selectedCityIssue = null;
      if (selectedIssuePreview) selectedIssuePreview.hidden = true;
    }

    // Update Stats
    function updateStats() {
      const stats = service.getStats();
      if (statTotalOpinions) statTotalOpinions.textContent = stats.totalOpinions;
      if (statActiveDiscussions) statActiveDiscussions.textContent = stats.activeDiscussions;
      if (statTotalSupports) statTotalSupports.textContent = stats.totalSupports;
    }

    // Character Counter for description
    if (opinionDescInput && descCounter) {
      opinionDescInput.addEventListener('input', () => {
        descCounter.textContent = `${opinionDescInput.value.length}/600`;
      });
    }

    // Issue Selection Change (Auto-Link Category, Location, and Photo from Topic)
    if (opinionIssueSelect) {
      opinionIssueSelect.addEventListener('change', () => {
        const issueId = opinionIssueSelect.value;
        selectedCityIssue = currentCityIssuesMap.get(issueId) || null;

        if (selectedCityIssue && selectedIssuePreview) {
          selectedIssuePreview.hidden = false;
          if (previewCategory) previewCategory.innerHTML = `<i data-icon="leaf"></i> ${escapeHtml(selectedCityIssue.category)}`;
          if (previewLocation) previewLocation.innerHTML = `<i data-icon="pin"></i> ${escapeHtml(selectedCityIssue.location)}`;

          if (previewMediaRow && previewMediaImg) {
            if (selectedCityIssue.image) {
              previewMediaImg.src = selectedCityIssue.image;
              previewMediaRow.hidden = false;
            } else {
              previewMediaRow.hidden = true;
            }
          }

          // Suggest / highlight matching preset tag if applicable
          for (const btn of presetTags) {
            const tag = btn.dataset.tag;
            if (selectedCityIssue.tags && selectedCityIssue.tags.some(t => t.toLowerCase() === tag.toLowerCase())) {
              btn.classList.add('active');
            }
          }
          if (window.renderIcons) window.renderIcons(selectedIssuePreview);
        } else if (selectedIssuePreview) {
          selectedIssuePreview.hidden = true;
        }
      });
    }

    // Open Share Opinion Popup Modal Dialog (Just like Sign Up modal)
    if (openShareBtn && composerDialog) {
      openShareBtn.addEventListener('click', () => {
        loadAndRenderCityIssues();
        composerStatus.textContent = '';
        composerStatus.className = 'composer-status';
        composerDialog.showModal();
        opinionIssueSelect?.focus();
      });
    }

    // Close Dialog on [data-close] or .close button click
    document.querySelectorAll('dialog [data-close], dialog .close').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.closest('dialog')?.close();
      });
    });

    // Close Dialog on Backdrop Click
    for (const dlg of [composerDialog, editDialog, reportDialog]) {
      if (dlg) {
        dlg.addEventListener('click', event => {
          if (event.target === dlg) {
            dlg.close();
          }
        });
      }
    }

    // Quick Tag Selection
    for (const tagBtn of presetTags) {
      tagBtn.addEventListener('click', () => {
        tagBtn.classList.toggle('active');
        const activeTags = [...document.querySelectorAll('.tag-btn.active')].map(b => b.dataset.tag);
        const currentCustom = customTagsInput.value
          .split(',')
          .map(t => t.trim())
          .filter(t => t && !t.startsWith('#') && !activeTags.includes(t.replace(/^#/, '')));
        const combined = [...activeTags, ...currentCustom];
        customTagsInput.value = combined.join(', ');
      });
    }

    // Submit Opinion Form
    if (opinionForm) {
      opinionForm.addEventListener('submit', async event => {
        event.preventDefault();
        composerStatus.textContent = '';
        composerStatus.className = 'composer-status';

        if (!selectedCityIssue) {
          composerStatus.textContent = 'Please select a trending issue from the dropdown.';
          composerStatus.className = 'composer-status error';
          opinionIssueSelect?.focus();
          return;
        }

        const description = opinionDescInput.value.trim();
        if (!description) {
          composerStatus.textContent = 'Please describe your perspective or proposed solution.';
          composerStatus.className = 'composer-status error';
          opinionDescInput?.focus();
          return;
        }

        const rawTags = customTagsInput.value
          .split(',')
          .map(t => t.trim().replace(/^#/, ''))
          .filter(Boolean);

        const currentUser = getCurrentUser();
        const author = currentUser ? currentUser.name : 'Citizen Voice';
        const authorAvatar = currentUser?.photo || '';

        const opinion = {
          title: selectedCityIssue.title,
          description,
          category: selectedCityIssue.category,
          location: selectedCityIssue.location,
          tags: rawTags.length > 0 ? rawTags : (selectedCityIssue.tags || ['CommunityIdea']),
          author,
          authorAvatar,
          image: selectedCityIssue.image || '',
          linkedPhotos: selectedCityIssue.images || [],
          linkedReportId: selectedCityIssue.reportId
        };
        if (sharedOpinionPanel && !sharedOpinionPanel.hidden) {
          const submit = opinionForm.querySelector('[type="submit"]');
          if (submit.disabled) return;
          submit.disabled = true;
          try {
            await requestCommunity('opinions', {
              title: opinion.title, description: opinion.description, reportId: opinion.linkedReportId
            });
            refreshSharedOpinions();
          } catch (error) {
            composerStatus.textContent = error.message;
            return;
          } finally { submit.disabled = false; }
        } else {
          service.addOpinion(opinion);
        }

        // Reset form & close popup modal
        opinionForm.reset();
        selectedCityIssue = null;
        if (selectedIssuePreview) selectedIssuePreview.hidden = true;
        for (const b of presetTags) b.classList.remove('active');
        if (descCounter) descCounter.textContent = '0/600';
        if (window.syncCustomDropdown) window.syncCustomDropdown(opinionIssueSelect);

        if (composerDialog && composerDialog.open) {
          composerDialog.close();
        }

        showToast('Opinion published successfully!');
        updateStats();

        // Switch to Feed tab and render
        switchTab('feed');
      });
    }

    // Edit Form Event Listeners
    if (editTitleInput && editTitleCounter) {
      editTitleInput.addEventListener('input', () => {
        editTitleCounter.textContent = `${editTitleInput.value.length}/100`;
      });
    }
    if (editDescInput && editDescCounter) {
      editDescInput.addEventListener('input', () => {
        editDescCounter.textContent = `${editDescInput.value.length}/600`;
      });
    }

    if (editImageUploadZone) {
      editImageUploadZone.addEventListener('click', () => {
        editImageFileInput?.click();
      });
    }

    if (editImageFileInput) {
      editImageFileInput.addEventListener('change', () => {
        const file = editImageFileInput.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          showToast('Please select a valid image file (JPG, PNG, or WebP).');
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          showToast('Image size must be under 5 MB.');
          return;
        }
        const reader = new FileReader();
        reader.onload = e => {
          currentEditingImageBase64 = e.target.result;
          editImagePreviewImg.src = currentEditingImageBase64;
          editImagePreviewWrapper.hidden = false;
          editImageUploadZone.hidden = true;
        };
        reader.readAsDataURL(file);
      });
    }

    if (editImageRemoveBtn) {
      editImageRemoveBtn.addEventListener('click', () => {
        currentEditingImageBase64 = '';
        if (editImageFileInput) editImageFileInput.value = '';
        editImagePreviewWrapper.hidden = true;
        editImageUploadZone.hidden = false;
        editImagePreviewImg.src = '';
      });
    }

    if (editForm) {
      editForm.addEventListener('submit', event => {
        event.preventDefault();
        const id = editOpinionId.value;
        const title = editTitleInput.value.trim();
        const description = editDescInput.value.trim();
        const category = editCategorySelect.value;
        const locationVal = editLocationInput.value.trim() || 'Patna, Bihar';
        const rawTags = editTagsInput.value
          .split(',')
          .map(t => t.trim().replace(/^#/, ''))
          .filter(Boolean);

        if (!title || !description || !category) {
          showToast('Please provide title, category, and description.');
          return;
        }

        const updated = service.updateOpinion(id, {
          title,
          description,
          category,
          location: locationVal,
          tags: rawTags,
          image: currentEditingImageBase64
        });

        if (updated) {
          editDialog.close();
          renderOpinions();
          updateStats();
          showToast('Opinion updated successfully!');
        }
      });
    }

    // Tabs Switching
    for (const btn of tabButtons) {
      btn.addEventListener('click', () => {
        switchTab(btn.dataset.tab);
      });
    }

    function switchTab(tabName) {
      currentTab = tabName;
      for (const btn of tabButtons) {
        const isSelected = btn.dataset.tab === tabName;
        btn.setAttribute('aria-selected', String(isSelected));
      }

      if (feedContainer) feedContainer.hidden = false;
      renderOpinions();
    }

    // Filter & Search Handlers
    if (searchInput) searchInput.addEventListener('input', () => renderCurrentView());
    if (searchClear) searchClear.addEventListener('click', () => {
      searchInput.value = '';
      renderCurrentView();
    });
    if (categoryFilter) categoryFilter.addEventListener('change', () => renderCurrentView());
    if (locationFilter) locationFilter.addEventListener('change', () => renderCurrentView());
    if (sortFilter) sortFilter.addEventListener('change', () => renderCurrentView());

    function renderCurrentView() {
      renderOpinions();
    }

    // Filter Opinions Logic
    function getFilteredOpinions() {
      let list = service.getOpinions();
      const query = (searchInput?.value || '').trim().toLowerCase();
      const selectedCategory = categoryFilter?.value || '';
      const selectedLocation = locationFilter?.value || '';
      const sortBy = sortFilter?.value || 'latest';
      const currentUser = getCurrentUser();

      // Tab specific filtering
      if (currentTab === 'saved') {
        const savedIds = service.getSaved();
        list = list.filter(op => savedIds.includes(op.id));
      } else if (currentTab === 'my-opinions') {
        if (currentUser) {
          list = list.filter(op => op.author === currentUser.name);
        } else {
          list = list.filter(op => op.author === 'Citizen Voice');
        }
      } else if (currentTab === 'trending') {
        // Filter or rank by trending score
        list = list.filter(op => service.calculateTrendingScore(op) > 15 || (op.supports || 0) >= 20);
      }

      // Search Query Filter
      if (query) {
        list = list.filter(op => {
          const matchTitle = op.title.toLowerCase().includes(query);
          const matchDesc = op.description.toLowerCase().includes(query);
          const matchTags = (op.tags || []).some(t => t.toLowerCase().includes(query.replace(/^#/, '')));
          const matchAuthor = (op.author || '').toLowerCase().includes(query);
          return matchTitle || matchDesc || matchTags || matchAuthor;
        });
      }

      // Category Filter
      if (selectedCategory) {
        list = list.filter(op => op.category === selectedCategory);
      }

      // Location Filter
      if (selectedLocation) {
        if (selectedLocation === 'india') {
          // All
        } else if (selectedLocation === 'state') {
          list = list.filter(op => op.location.toLowerCase().includes('bihar'));
        } else if (selectedLocation === 'city') {
          list = list.filter(op => op.location.toLowerCase().includes('patna'));
        }
      }

      // Sorting
      if (currentTab === 'trending' || sortBy === 'trending') {
        list.sort((a, b) => service.calculateTrendingScore(b) - service.calculateTrendingScore(a));
      } else if (sortBy === 'most-supported') {
        list.sort((a, b) => (b.supports || 0) - (a.supports || 0));
      } else if (sortBy === 'most-discussed') {
        list.sort((a, b) => service.countTotalComments(b) - service.countTotalComments(a));
      } else {
        // latest
        list.sort((a, b) => b.createdAt - a.createdAt);
      }

      return list;
    }

    function isUserOpinion(op, currentUser) {
      if (!op) return false;
      const myIds = service.getMyOpinionIds();
      if (myIds.includes(op.id)) return true;
      if (currentUser && op.author && op.author === currentUser.name) return true;
      if (!currentUser && (op.author === 'Citizen Voice' || (op.id.startsWith('op-') && !['op-1','op-2','op-3','op-4','op-5'].includes(op.id)))) {
        return true;
      }
      return false;
    }

    // Render Opinion Cards
    function renderOpinions() {
      const opinions = getFilteredOpinions();
      const savedIds = service.getSaved();
      const supportedIds = service.getSupports();
      const currentUser = getCurrentUser();

      feedContainer.innerHTML = '';

      if (opinions.length === 0) {
        emptyState.hidden = false;
        const msg = currentTab === 'saved'
          ? 'You have not saved any community opinions yet. Click the bookmark icon on any card to save it.'
          : currentTab === 'my-opinions'
            ? 'You have not posted any opinions yet. Use the "Share Your Opinion" section above to contribute.'
            : 'No community opinions match your active search and filters.';
        emptyState.querySelector('p').textContent = msg;
        return;
      }
      emptyState.hidden = true;

      for (const op of opinions) {
        const isSupported = supportedIds.includes(op.id);
        const isSaved = savedIds.includes(op.id);
        const isTrending = service.calculateTrendingScore(op) > 22;
        const totalComments = service.countTotalComments(op);
        const isOwner = isUserOpinion(op, currentUser);

        const card = document.createElement('article');
        card.className = 'opinion-card';
        card.id = op.id;

        // Avatar
        const initials = op.author ? op.author.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'CV';
        const avatarHtml = op.authorAvatar
          ? `<img src="${op.authorAvatar}" alt="${op.author}">`
          : `<span>${initials}</span>`;

        // Tags
        const tagsHtml = (op.tags || []).map(t => `<span class="opinion-tag-pill">#${t}</span>`).join('');

        // Attached Image
        const linkedImages = Array.isArray(op.linkedPhotos) ? op.linkedPhotos.filter(url => typeof url === 'string' && /^\/api\/media\/\d+$/.test(url)) : [];
        const images = [...new Set([op.image, ...linkedImages].filter(Boolean))];
        const imgHtml = images.map(url => `<div class="opinion-image-preview" data-zoom-img="${escapeAttr(url)}" title="Click to enlarge image">
          <img src="${escapeAttr(url)}" alt="Community attachment for ${escapeAttr(op.title)}" loading="lazy">
        </div>`).join('');

        // Comments list HTML
        const commentsListHtml = renderCommentsListHtml(op.comments || []);

        // Description collapse & expand
        const descText = op.description || '';
        const lineCount = descText.split('\n').filter(Boolean).length;
        const isLongDesc = descText.length > 170 || lineCount >= 4;
        const isExpanded = expandedOpinions.has(op.id);
        const descHtml = `
          <div class="opinion-desc-wrapper ${isExpanded ? 'is-expanded' : ''}" data-opinion-id="${op.id}">
            <p class="opinion-desc-text ${isLongDesc ? 'clampable' : ''}">${escapeHtml(descText)}</p>
            ${isLongDesc ? `
              <button type="button" class="desc-toggle-btn" data-action="toggle-desc" data-id="${op.id}" aria-expanded="${String(isExpanded)}">
                ${isExpanded ? 'Show less' : '... More'}
              </button>
            ` : ''}
          </div>
        `;

        card.innerHTML = `
          <header class="opinion-card-header">
            <div class="opinion-author-meta">
              <div class="opinion-avatar">${avatarHtml}</div>
              <div class="author-info">
                <div class="author-name-row">
                  <span class="author-name">${escapeHtml(op.author || 'Citizen Voice')}</span>
                  <span class="post-time">${formatTimeAgo(op.createdAt)}</span>
                </div>
                <span class="author-location"><i data-icon="pin"></i> ${escapeHtml(op.location || 'India')}</span>
              </div>
            </div>
            <div class="opinion-card-header-actions">
              <div class="opinion-card-badges">
                <span class="category-chip"><i data-icon="leaf"></i> ${escapeHtml(op.category)}</span>
                ${isTrending ? '<span class="trending-chip"><i data-icon="flame"></i> Trending</span>' : ''}
              </div>
              <div class="opinion-menu-container">
                <button type="button" class="opinion-more-btn" data-action="toggle-menu" data-id="${op.id}" aria-label="More options" aria-haspopup="menu" aria-expanded="false" title="More options">
                  <i data-icon="dots"></i>
                </button>
                <div class="opinion-dropdown-menu" id="menu-${op.id}" role="menu" hidden>
                  ${isOwner ? `
                    <button type="button" class="dropdown-item" data-action="edit-opinion" data-id="${op.id}" role="menuitem">
                      <i data-icon="edit"></i> Edit Opinion
                    </button>
                    <button type="button" class="dropdown-item danger" data-action="delete-opinion" data-id="${op.id}" role="menuitem">
                      <i data-icon="trash"></i> Delete Opinion
                    </button>
                    <div class="dropdown-divider"></div>
                  ` : ''}
                  <button type="button" class="dropdown-item" data-action="share" data-id="${op.id}" role="menuitem">
                    <i data-icon="share"></i> Share Link
                  </button>
                  <button type="button" class="dropdown-item" data-action="copy-text" data-id="${op.id}" role="menuitem">
                    <i data-icon="copy"></i> Copy Text
                  </button>
                  <button type="button" class="dropdown-item" data-action="save" data-id="${op.id}" role="menuitem">
                    <i data-icon="bookmark"></i> ${isSaved ? 'Remove from Saved' : 'Save Opinion'}
                  </button>
                  ${!isOwner ? `
                    <div class="dropdown-divider"></div>
                    <button type="button" class="dropdown-item danger" data-action="report" data-id="${op.id}" role="menuitem">
                      <i data-icon="flag"></i> Report Opinion
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
          </header>
          <div class="opinion-card-body ${op.image ? 'has-media' : ''}">
            <div class="opinion-card-text">
              <h3 class="opinion-title">${escapeHtml(op.title)}</h3>
              ${descHtml}
              ${tagsHtml ? `<div class="opinion-tags-list">${tagsHtml}</div>` : ''}
            </div>
            ${images.length ? `
              <div class="opinion-card-media">
                ${imgHtml}
              </div>
            ` : ''}
          </div>
          <footer class="opinion-engagement-bar">
            <div class="engagement-actions">
              <button class="engage-btn" data-action="support" data-id="${op.id}" aria-pressed="${String(isSupported)}" title="Support this opinion">
                <i data-icon="heart"></i>
                <span>Support</span>
                <span class="engage-count">${op.supports || 0}</span>
              </button>
              <button class="engage-btn" data-action="toggle-comments" data-id="${op.id}" aria-expanded="false" title="View & write comments">
                <i data-icon="comment"></i>
                <span>Discussion</span>
                <span class="engage-count">${totalComments}</span>
              </button>
              <button class="engage-btn" data-action="save" data-id="${op.id}" aria-pressed="${String(isSaved)}" title="Bookmark opinion">
                <i data-icon="bookmark"></i>
                <span>${isSaved ? 'Saved' : 'Save'}</span>
              </button>
              <button class="engage-btn" data-action="share" data-id="${op.id}" title="Share this opinion">
                <i data-icon="share"></i>
                <span>Share</span>
              </button>
            </div>
            <button class="engage-btn report-btn" data-action="report" data-id="${op.id}" title="Report inappropriate opinion">
              <i data-icon="flag"></i>
              <span>Report</span>
            </button>
          </footer>
          <section class="opinion-comments-drawer" id="comments-${op.id}" hidden>
            <h4 class="comments-heading">Community Discussion (<span class="comment-count-badge">${totalComments}</span>)</h4>
            <form class="comment-input-row" data-opinion-id="${op.id}">
              <input type="text" placeholder="Add your constructive voice to this discussion..." required maxlength="280">
              <button class="pill bright comment-submit-btn" type="submit">Post</button>
            </form>
            <div class="comments-list">${commentsListHtml}</div>
          </section>
        `;

        feedContainer.appendChild(card);
      }

      updateDescToggles(feedContainer);
      if (window.renderIcons) window.renderIcons(feedContainer);
    }

    function updateDescToggles(container = feedContainer) {
      container.querySelectorAll('.opinion-desc-wrapper').forEach(wrapper => {
        const textEl = wrapper.querySelector('.opinion-desc-text');
        const id = wrapper.dataset.opinionId;
        if (!textEl || !id) return;
        if (expandedOpinions.has(id)) return;

        let btn = wrapper.querySelector('.desc-toggle-btn');
        const overflows = textEl.scrollHeight > textEl.clientHeight + 2;

        if (overflows && !btn) {
          btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'desc-toggle-btn';
          btn.dataset.action = 'toggle-desc';
          btn.dataset.id = id;
          btn.setAttribute('aria-expanded', 'false');
          btn.textContent = '... More';
          textEl.classList.add('clampable');
          wrapper.appendChild(btn);
        } else if (!overflows && btn && textEl.textContent.length < 160 && (textEl.textContent.match(/\n/g) || []).length < 3) {
          btn.remove();
          textEl.classList.remove('clampable');
        }
      });
    }

    // Comments HTML Builder
    function renderCommentsListHtml(comments) {
      if (!comments || comments.length === 0) {
        return '<p class="stat-subtext" style="margin:.25rem 0;">No comments yet. Be the first to share your perspective!</p>';
      }

      return comments.map(c => {
        const repliesHtml = (c.replies && c.replies.length > 0)
          ? `<div class="replies-nested-list">
              ${c.replies.map(r => `
                <div class="reply-item">
                  <div class="comment-header">
                    <span class="comment-author">${escapeHtml(r.author)}</span>
                    <span class="comment-time">${formatTimeAgo(r.createdAt)}</span>
                  </div>
                  <p class="comment-text">${escapeHtml(r.text)}</p>
                </div>
              `).join('')}
             </div>`
          : '';

        return `
          <div class="comment-item" id="${c.id}">
            <div class="comment-header">
              <div class="comment-author-info">
                <span class="comment-author">${escapeHtml(c.author)}</span>
                <span class="comment-time">${formatTimeAgo(c.createdAt)}</span>
              </div>
            </div>
            <p class="comment-text">${escapeHtml(c.text)}</p>
            <div class="comment-reply-action">
              <button type="button" class="reply-btn" data-reply-to="${c.id}"><i data-icon="reply"></i> Reply</button>
              <form class="reply-form" data-parent-comment="${c.id}" hidden>
                <input type="text" placeholder="Write a reply..." required maxlength="200">
                <button class="pill bright" type="submit">Reply</button>
              </form>
            </div>
            ${repliesHtml}
          </div>
        `;
      }).join('');
    }



    function closeAllDropdownMenus() {
      document.querySelectorAll('.opinion-dropdown-menu').forEach(menu => {
        menu.hidden = true;
        const btn = menu.parentElement?.querySelector('.opinion-more-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    }

    function openEditOpinionModal(id) {
      const op = service.getOpinions().find(o => o.id === id);
      if (!op || !editDialog) return;

      editOpinionId.value = op.id;
      editTitleInput.value = op.title || '';
      if (editTitleCounter) editTitleCounter.textContent = `${(op.title || '').length}/100`;
      editDescInput.value = op.description || '';
      if (editDescCounter) editDescCounter.textContent = `${(op.description || '').length}/600`;
      if (editCategorySelect) editCategorySelect.value = op.category || 'Roads & Transport';
      if (editLocationInput) editLocationInput.value = op.location || '';
      if (editTagsInput) editTagsInput.value = (op.tags || []).join(', ');

      currentEditingImageBase64 = op.image || '';
      if (currentEditingImageBase64) {
        editImagePreviewImg.src = currentEditingImageBase64;
        editImagePreviewWrapper.hidden = false;
        editImageUploadZone.hidden = true;
      } else {
        editImagePreviewWrapper.hidden = true;
        editImageUploadZone.hidden = false;
        editImagePreviewImg.src = '';
      }

      if (window.renderIcons) window.renderIcons(editDialog);
      editDialog.showModal();
    }

    // Global Click Delegation
    document.addEventListener('click', event => {
      // Dropdown Menu Toggle (Three Dots)
      const menuBtn = event.target.closest('[data-action="toggle-menu"]');
      if (menuBtn) {
        event.stopPropagation();
        const id = menuBtn.dataset.id;
        const menu = document.getElementById(`menu-${id}`);
        if (menu) {
          const isHidden = menu.hidden;
          closeAllDropdownMenus();
          menu.hidden = !isHidden;
          menuBtn.setAttribute('aria-expanded', String(isHidden));
        }
        return;
      }

      // Close dropdowns when clicking outside
      if (!event.target.closest('.opinion-menu-container')) {
        closeAllDropdownMenus();
      }

      // Edit Opinion Action
      const editBtn = event.target.closest('[data-action="edit-opinion"]');
      if (editBtn) {
        const id = editBtn.dataset.id;
        closeAllDropdownMenus();
        openEditOpinionModal(id);
        return;
      }

      // Delete Opinion Action
      const deleteBtn = event.target.closest('[data-action="delete-opinion"]');
      if (deleteBtn) {
        const id = deleteBtn.dataset.id;
        closeAllDropdownMenus();
        if (confirm('Are you sure you want to delete your opinion? This action cannot be undone.')) {
          const success = service.deleteOpinion(id);
          if (success) {
            expandedOpinions.delete(id);
            renderOpinions();
            updateStats();
            showToast('Opinion deleted successfully!');
          }
        }
        return;
      }

      // Copy Text Action
      const copyBtn = event.target.closest('[data-action="copy-text"]');
      if (copyBtn) {
        const id = copyBtn.dataset.id;
        closeAllDropdownMenus();
        const op = service.getOpinions().find(o => o.id === id);
        if (op) {
          const fullText = `${op.title}\n\n${op.description}`;
          if (navigator.clipboard) {
            navigator.clipboard.writeText(fullText).then(() => {
              showToast('Opinion text copied to clipboard!');
            }).catch(() => {
              showToast('Could not copy text.');
            });
          }
        }
        return;
      }

      // 0. Toggle Description (Read More / Show less)
      const descBtn = event.target.closest('[data-action="toggle-desc"]');
      if (descBtn) {
        const id = descBtn.dataset.id;
        const wrapper = descBtn.closest('.opinion-desc-wrapper');
        if (wrapper && id) {
          const isNowExpanded = !expandedOpinions.has(id);
          if (isNowExpanded) {
            expandedOpinions.add(id);
          } else {
            expandedOpinions.delete(id);
          }
          wrapper.classList.toggle('is-expanded', isNowExpanded);
          descBtn.textContent = isNowExpanded ? 'Show less' : '... More';
          descBtn.setAttribute('aria-expanded', String(isNowExpanded));
        }
        return;
      }

      // 1. Support Action
      const supportBtn = event.target.closest('[data-action="support"]');
      if (supportBtn) {
        const id = supportBtn.dataset.id;
        const res = service.toggleSupport(id);
        supportBtn.setAttribute('aria-pressed', String(res.supported));
        const countSpan = supportBtn.querySelector('.engage-count');
        if (countSpan) countSpan.textContent = res.count;
        updateStats();
        showToast(res.supported ? 'Supported! Thank you for backing this idea.' : 'Support removed.');
        return;
      }

      // 2. Toggle Comments Drawer
      const commentBtn = event.target.closest('[data-action="toggle-comments"]');
      if (commentBtn) {
        const id = commentBtn.dataset.id;
        const drawer = document.querySelector(`#comments-${id}`);
        if (drawer) {
          const isHidden = drawer.hidden;
          drawer.hidden = !isHidden;
          commentBtn.setAttribute('aria-expanded', String(isHidden));
          if (isHidden) {
            drawer.querySelector('input')?.focus();
          }
        }
        return;
      }

      // 3. Save / Bookmark Action
      const saveBtn = event.target.closest('[data-action="save"]');
      if (saveBtn) {
        const id = saveBtn.dataset.id;
        const saved = service.toggleSave(id);
        saveBtn.setAttribute('aria-pressed', String(saved));
        const textSpan = saveBtn.querySelector('span:not(.engage-count)');
        if (textSpan) textSpan.textContent = saved ? 'Saved' : 'Save';
        showToast(saved ? 'Saved to your bookmarked opinions!' : 'Removed from saved opinions.');
        if (currentTab === 'saved') renderOpinions();
        return;
      }

      // 4. Share Action
      const shareBtn = event.target.closest('[data-action="share"]');
      if (shareBtn) {
        const id = shareBtn.dataset.id;
        const shareUrl = `${location.origin}${location.pathname}#${id}`;
        if (navigator.share) {
          navigator.share({
            title: 'EBFK-PUBLIC Opinion',
            text: 'Check out this community civic opinion on EBFK-PUBLIC',
            url: shareUrl
          }).catch(() => {});
        } else {
          navigator.clipboard.writeText(shareUrl).then(() => {
            showToast('Link copied to clipboard!');
          }).catch(() => {
            showToast(`Share link: ${shareUrl}`);
          });
        }
        return;
      }

      // 5. Open Report Dialog
      const reportBtn = event.target.closest('[data-action="report"]');
      if (reportBtn) {
        const id = reportBtn.dataset.id;
        reportingOpinionId = id;
        if (reportDialog) {
          reportDialog.showModal();
        }
        return;
      }

      // 6. Reply toggle on comment
      const replyBtn = event.target.closest('[data-reply-to]');
      if (replyBtn) {
        const commentId = replyBtn.dataset.replyTo;
        const commentItem = document.getElementById(commentId);
        if (commentItem) {
          const form = commentItem.querySelector('.reply-form');
          if (form) {
            form.hidden = !form.hidden;
            if (!form.hidden) form.querySelector('input')?.focus();
          }
        }
        return;
      }



      // 8. Image Zoom Modal
      const zoomImg = event.target.closest('[data-zoom-img]');
      if (zoomImg) {
        const src = zoomImg.dataset.zoomImg;
        let zoomDialog = document.querySelector('#opinion-image-zoom-dialog');
        if (!zoomDialog) {
          zoomDialog = document.createElement('dialog');
          zoomDialog.id = 'opinion-image-zoom-dialog';
          zoomDialog.className = 'photo-viewer';
          zoomDialog.innerHTML = `
            <button class="close" type="button" aria-label="Close">×</button>
            <h2 style="color:#c6ff71; margin:0 0 .75rem;">Community Attachment Preview</h2>
            <div style="text-align:center;"><img id="zoom-dialog-img" style="max-width:100%; max-height:75dvh; object-fit:contain; border-radius:.65rem; border:1px solid #366d42;"></div>
          `;
          zoomDialog.querySelector('.close').addEventListener('click', () => zoomDialog.close());
          document.body.appendChild(zoomDialog);
        }
        zoomDialog.querySelector('#zoom-dialog-img').src = src;
        zoomDialog.showModal();
        return;
      }
    });

    // Handle Comment Submit
    document.addEventListener('submit', event => {
      // Top-level comment
      const commentForm = event.target.closest('.comment-input-row');
      if (commentForm) {
        event.preventDefault();
        const opinionId = commentForm.dataset.opinionId;
        const input = commentForm.querySelector('input');
        const text = input ? input.value.trim() : '';
        if (!text) return;

        const user = getCurrentUser();
        const author = user ? user.name : 'Citizen Contributor';

        const res = service.addComment(opinionId, text, author);
        if (res) {
          input.value = '';
          showToast('Comment posted!');
          updateStats();
          // Update card comments drawer list
          const drawer = document.querySelector(`#comments-${opinionId}`);
          if (drawer) {
            const listDiv = drawer.querySelector('.comments-list');
            const op = service.getOpinions().find(o => o.id === opinionId);
            if (listDiv && op) {
              listDiv.innerHTML = renderCommentsListHtml(op.comments || []);
              drawer.querySelector('.comment-count-badge').textContent = res.totalComments;
              const card = document.getElementById(opinionId);
              if (card) {
                const countSpan = card.querySelector('[data-action="toggle-comments"] .engage-count');
                if (countSpan) countSpan.textContent = res.totalComments;
              }
              if (window.renderIcons) window.renderIcons(listDiv);
            }
          }
        }
        return;
      }

      // Nested reply
      const replyForm = event.target.closest('.reply-form');
      if (replyForm) {
        event.preventDefault();
        const parentCommentId = replyForm.dataset.parentComment;
        const card = replyForm.closest('.opinion-card');
        const opinionId = card ? card.id : null;
        const input = replyForm.querySelector('input');
        const text = input ? input.value.trim() : '';
        if (!text || !opinionId) return;

        const user = getCurrentUser();
        const author = user ? user.name : 'Citizen Contributor';

        const res = service.addComment(opinionId, text, author, parentCommentId);
        if (res) {
          input.value = '';
          replyForm.hidden = true;
          showToast('Reply posted!');
          updateStats();
          const drawer = document.querySelector(`#comments-${opinionId}`);
          if (drawer) {
            const listDiv = drawer.querySelector('.comments-list');
            const op = service.getOpinions().find(o => o.id === opinionId);
            if (listDiv && op) {
              listDiv.innerHTML = renderCommentsListHtml(op.comments || []);
              drawer.querySelector('.comment-count-badge').textContent = res.totalComments;
              const countSpan = card.querySelector('[data-action="toggle-comments"] .engage-count');
              if (countSpan) countSpan.textContent = res.totalComments;
              if (window.renderIcons) window.renderIcons(listDiv);
            }
          }
        }
        return;
      }

      // Report form
      if (event.target === reportForm) {
        event.preventDefault();
        const reasonInput = reportForm.querySelector('input[name="report-reason"]:checked');
        const reason = reasonInput ? reasonInput.value : 'Inappropriate content';
        if (reportingOpinionId) {
          const success = service.reportOpinion(reportingOpinionId, reason);
          if (reportDialog) reportDialog.close();
          showToast(success ? 'Report submitted. Our moderation team will review this.' : 'You have already reported this opinion.');
          reportingOpinionId = null;
        }
        return;
      }
    });

    // Close Report Dialog Button
    const reportClose = reportDialog?.querySelector('.close');
    if (reportClose) {
      reportClose.addEventListener('click', () => {
        reportDialog.close();
        reportingOpinionId = null;
      });
    }

    // Listen for Auth Profile Changes
    window.addEventListener('ebfk-account-change', () => {
      const user = getCurrentUser();
      loadAndRenderCityIssues();
      if (currentTab === 'my-opinions') renderOpinions();
      updateStats();
      if (user) {
        showToast(`Signed in as ${user.name}`);
      }
    });

    // Helper to sanitize HTML strings
    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeAttr(str) {
      if (!str) return '';
      return String(str).replace(/"/g, '&quot;');
    }

    // Initial render and URL state routing
    updateStats();
    loadAndRenderCityIssues();

    const params = new URLSearchParams(location.search);
    const initialTab = params.get('tab') || location.hash.replace(/^#/, '');
    if (['feed', 'trending', 'my-opinions', 'saved'].includes(initialTab)) {
      switchTab(initialTab);
    } else {
      renderOpinions();
    }

    if (params.get('composer') === 'open' && composerDialog) {
      composerDialog.showModal();
      loadAndRenderCityIssues();
    }
  });
})();

const sharedOpinionPanel = document.querySelector('#shared-opinions-panel');
const sharedOpinionList = document.querySelector('#shared-opinions-list');
const sharedOpinionMore = document.querySelector('#shared-opinions-more');
const sharedOpinionStatus = document.querySelector('#shared-opinions-status');
const knownSharedOpinions = new Set();
const sharedCommentRefreshers = new Set();
let sharedOpinionCursor;
let sharedOpinionHasOlderPage = false;
let sharedLoading = false;
let sharedSse;

function makeSharedOpinion({ _id, title, description, author, city, state, reportId }) {
  const article = document.createElement('article');
  article.className = 'opinion-card';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const byline = document.createElement('p');
  byline.textContent = [author,city,state].filter(Boolean).join(' · ');
  const copy = document.createElement('p');
  copy.textContent = description;
  article.append(heading,byline,copy);
  if (Number.isSafeInteger(reportId)) {
    const link = document.createElement('a');
    link.href = 'explore.html#report-' + reportId;
    link.textContent = 'Open original report and photos';
    article.append(link);
    fetch('/api/reports/' + reportId).then(response => response.ok ? response.json() : null).then(report => {
      if (!report) return;
      for (const media of report.evidence || []) {
        if (!media.type.startsWith('image/') || !/^\/api\/media\/\d+$/.test(media.url)) continue;
        const photo = document.createElement('img');
        photo.src = media.url;
        photo.alt = 'Photo from linked report';
        photo.loading = 'lazy';
        photo.className = 'shared-opinion-photo';
        article.insertBefore(photo,link);
      }
    }).catch(() => {});
  }
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = 'Comments';
  const comments = document.createElement('ul');
  const moreComments = document.createElement('button');
  moreComments.type = 'button';
  moreComments.textContent = 'Load more comments';
  moreComments.hidden = true;
  const form = document.createElement('form');
  form.innerHTML = '<label>Comment<textarea name="message" maxlength="600" required></textarea></label><button type="submit" class="pill bright">Post Comment</button><p role="status"></p>';
  const commentStatus = form.querySelector('p');
  let next;
  let loading = false;
  const endpoint = 'opinions/' + encodeURIComponent(_id) + '/comments';
  async function loadComments(append = false) {
    if (loading) return;
    loading = true;
    try {
      const page = await requestCommunity(endpoint + (append && next ? '?after=' + encodeURIComponent(next) : ''));
      if (!append) comments.replaceChildren();
      for (const comment of page.items) {
        const item = document.createElement('li');
        item.textContent = comment.author + ': ' + comment.message;
        comments.append(item);
      }
      next = page.next;
      moreComments.hidden = !next;
      commentStatus.textContent = '';
    } catch (error) { commentStatus.textContent = error.message; }
    finally { loading = false; }
  }
  const refreshComments = () => {
    if (details.open && moreComments.hidden) loadComments();
  };
  details.addEventListener('toggle', () => {
    if (details.open) {
      sharedCommentRefreshers.add(refreshComments);
      loadComments();
    } else {
      sharedCommentRefreshers.delete(refreshComments);
    }
  });
  moreComments.addEventListener('click', () => loadComments(true));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await requestCommunity(endpoint, {message:form.elements.message.value});
      form.reset();
      await loadComments();
    } catch (error) { commentStatus.textContent = error.message; }
    finally { button.disabled = false; }
  });
  details.append(summary,comments,moreComments,form);
  article.append(details);
  return article;
}

async function refreshSharedOpinions(append = false) {
  if (sharedLoading || (append && !sharedOpinionCursor)) return;
  sharedLoading = true;
  try {
    const page = await requestCommunity('opinions' + (append ? '?before=' + encodeURIComponent(sharedOpinionCursor) : ''));
    for (const opinion of append ? page.items : page.items.slice().reverse()) {
      if (knownSharedOpinions.has(opinion._id)) continue;
      knownSharedOpinions.add(opinion._id);
      const card = makeSharedOpinion(opinion);
      if (append) sharedOpinionList.append(card);
      else sharedOpinionList.prepend(card);
    }
    if (append) sharedOpinionHasOlderPage = true;
    if (append || !sharedOpinionHasOlderPage) sharedOpinionCursor = page.next;
    sharedOpinionMore.hidden = !sharedOpinionCursor;
    sharedOpinionPanel.hidden = false;
    if (!sharedSse) {
      sharedSse = new EventSource('/api/events');
      sharedSse.addEventListener('reports', () => {
        refreshSharedOpinions();
        sharedCommentRefreshers.forEach(refresh => refresh());
      });
    }
  } catch (error) {
    if (!sharedOpinionPanel.hidden) sharedOpinionStatus.textContent = error.message;
  } finally { sharedLoading = false; }
}

if (sharedOpinionPanel && /^https?:$/.test(location.protocol)) {
  sharedOpinionMore.addEventListener('click', () => refreshSharedOpinions(true));
  const suggestions = document.querySelector('#shared-suggestion-form');
  suggestions.addEventListener('submit', async event => {
    event.preventDefault();
    const button = suggestions.querySelector('button');
    button.disabled = true;
    try {
      await requestCommunity('suggestions',{message:suggestions.elements.message.value});
      suggestions.reset();
      sharedOpinionStatus.textContent = 'Suggestion sent.';
    } catch (error) { sharedOpinionStatus.textContent = error.message; }
    finally { button.disabled = false; }
  });
  refreshSharedOpinions();
}
