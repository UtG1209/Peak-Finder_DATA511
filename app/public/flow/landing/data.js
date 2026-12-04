/* Real values copied from app/public/data (hikes, hike_month, cost, travel, profiles/half-dome) by a one-off script.
   Quarter values: mean of monthly typical highs, sums of day counts (past years 2015-2024, 2020 left out).
   Cost: home Seattle, 1 traveller, 2 nights, default mode, the cost.ts formula incl. 15% buffer, rounded to $10. */
window.PF_DATA = {
 "hikes": [
  {
   "id": "delicate-arch",
   "name": "Delicate Arch",
   "park": "Arches National Park",
   "state": "UT",
   "diff": "moderate",
   "len": 3.0,
   "gain": 480,
   "top": 4771,
   "mode": "fly",
   "hours": 6.4,
   "photo": "../../photos/delicate-arch.jpg",
   "author": "Thomas Schoch",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:USA_Arches_NP_Delicate_Arch(1).jpg",
   "q": [
    {
     "q": 1,
     "high": 52,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 7.2,
     "cost": 1490
    },
    {
     "q": 2,
     "high": 83,
     "crowd": "busy",
     "smoky": 0.0,
     "wet": 5.3,
     "cost": 1710
    },
    {
     "q": 3,
     "high": 96,
     "crowd": "busy",
     "smoky": 0.0,
     "wet": 6.6,
     "cost": 1590
    },
    {
     "q": 4,
     "high": 58,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 7.9,
     "cost": 1480
    }
   ]
  },
  {
   "id": "half-dome",
   "name": "Half Dome",
   "park": "Yosemite National Park",
   "state": "CA",
   "diff": "hard",
   "len": 16.2,
   "gain": 4830,
   "top": 8800,
   "mode": "fly",
   "hours": 6.5,
   "photo": "../../photos/half-dome.jpg",
   "author": "Diliff",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Half_Dome_from_Glacier_Point,_Yosemite_NP_-_Diliff.jpg",
   "q": [
    {
     "q": 1,
     "high": 43,
     "crowd": "quiet",
     "smoky": 0.2,
     "wet": 23.2,
     "cost": 1500
    },
    {
     "q": 2,
     "high": 61,
     "crowd": "moderate",
     "smoky": 0.1,
     "wet": 9.4,
     "cost": 1460
    },
    {
     "q": 3,
     "high": 76,
     "crowd": "busy",
     "smoky": 10.4,
     "wet": 2.2,
     "cost": 1460
    },
    {
     "q": 4,
     "high": 53,
     "crowd": "quiet",
     "smoky": 3.7,
     "wet": 15.6,
     "cost": 1430
    }
   ]
  },
  {
   "id": "glacier-highline",
   "name": "Highline Trail to Granite Park Chalet",
   "park": "Glacier National Park",
   "state": "MT",
   "diff": "moderate",
   "len": 7.6,
   "gain": 800,
   "top": 7273,
   "mode": "fly",
   "hours": 4.9,
   "photo": "../../photos/glacier-highline.jpg",
   "author": "Greg Willis from Denver, CO, usa",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Highline_Trail_(4169004303).jpg",
   "q": [
    {
     "q": 1,
     "high": 35,
     "crowd": "quiet",
     "smoky": 0.2,
     "wet": 43.3,
     "cost": 1310
    },
    {
     "q": 2,
     "high": 59,
     "crowd": "quiet",
     "smoky": 0.3,
     "wet": 35.5,
     "cost": 1250
    },
    {
     "q": 3,
     "high": 73,
     "crowd": "busy",
     "smoky": 5.9,
     "wet": 19.3,
     "cost": 1620
    },
    {
     "q": 4,
     "high": 39,
     "crowd": "quiet",
     "smoky": 0.2,
     "wet": 45.2,
     "cost": 1300
    }
   ]
  },
  {
   "id": "angels-landing",
   "name": "Angels Landing",
   "park": "Zion National Park",
   "state": "UT",
   "diff": "hard",
   "len": 5.4,
   "gain": 1488,
   "top": 5759,
   "mode": "fly",
   "hours": 5.3,
   "photo": "../../photos/angels-landing.jpg",
   "author": "Diliff",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Zion_angels_landing_view.jpg",
   "q": [
    {
     "q": 1,
     "high": 59,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 16.7,
     "cost": 1440
    },
    {
     "q": 2,
     "high": 84,
     "crowd": "busy",
     "smoky": 0.0,
     "wet": 5.6,
     "cost": 1560
    },
    {
     "q": 3,
     "high": 97,
     "crowd": "busy",
     "smoky": 0.2,
     "wet": 9.2,
     "cost": 1490
    },
    {
     "q": 4,
     "high": 67,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 10.6,
     "cost": 1440
    }
   ]
  },
  {
   "id": "skyline-trail",
   "name": "Skyline Trail",
   "park": "Mount Rainier National Park",
   "state": "WA",
   "diff": "moderate",
   "len": 5.5,
   "gain": 1700,
   "top": 6901,
   "mode": "drive",
   "hours": 2.7,
   "photo": "../../photos/skyline-trail.jpg",
   "author": "Roller Coaster Philosophy",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Mount_Rainier_National_Park_-_53024017635.jpg",
   "q": [
    {
     "q": 1,
     "high": 34,
     "crowd": "quiet",
     "smoky": 0.7,
     "wet": 61.1,
     "cost": 680
    },
    {
     "q": 2,
     "high": 50,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 38.3,
     "cost": 680
    },
    {
     "q": 3,
     "high": 63,
     "crowd": "busy",
     "smoky": 3.1,
     "wet": 17.0,
     "cost": 680
    },
    {
     "q": 4,
     "high": 38,
     "crowd": "quiet",
     "smoky": 1.6,
     "wet": 59.8,
     "cost": 680
    }
   ]
  },
  {
   "id": "bright-angel-trail",
   "name": "Bright Angel Trail to Phantom Ranch",
   "park": "Grand Canyon National Park",
   "state": "AZ",
   "diff": "hard",
   "len": 9.9,
   "gain": 4314,
   "top": 6860,
   "mode": "fly",
   "hours": 9.9,
   "photo": "../../photos/bright-angel-trail.jpg",
   "author": "Bernard Spragg. NZ from Christchurch, New Zealand",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Last_light_in_the_Canyon._(51429129959).jpg",
   "q": [
    {
     "q": 1,
     "high": 46,
     "crowd": "quiet",
     "smoky": 0.0,
     "wet": 12.9,
     "cost": 1500
    },
    {
     "q": 2,
     "high": 71,
     "crowd": "busy",
     "smoky": 0.0,
     "wet": 7.2,
     "cost": 1680
    },
    {
     "q": 3,
     "high": 80,
     "crowd": "busy",
     "smoky": 0.1,
     "wet": 14.1,
     "cost": 1600
    },
    {
     "q": 4,
     "high": 54,
     "crowd": "moderate",
     "smoky": 0.3,
     "wet": 8.7,
     "cost": 1490
    }
   ]
  }
 ],
 "all": [
  {
   "id": "angels-landing",
   "name": "Angels Landing",
   "park": "Zion National Park",
   "state": "UT",
   "diff": "hard",
   "photo": "../../photos/angels-landing.jpg",
   "author": "Diliff",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Zion_angels_landing_view.jpg"
  },
  {
   "id": "bright-angel-trail",
   "name": "Bright Angel Trail to Phantom Ranch",
   "park": "Grand Canyon National Park",
   "state": "AZ",
   "diff": "hard",
   "photo": "../../photos/bright-angel-trail.jpg",
   "author": "Bernard Spragg. NZ from Christchurch, New Zealand",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Last_light_in_the_Canyon._(51429129959).jpg"
  },
  {
   "id": "cascade-pass-sahale",
   "name": "Cascade Pass to Sahale Glacier",
   "park": "North Cascades National Park",
   "state": "WA",
   "diff": "hard",
   "photo": "../../photos/cascade-pass-sahale.jpg",
   "author": "Jeff Hollett from Vancouver, WA, USA",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:The_Triplets_from_Sahale_Arm_(42126630090).jpg"
  },
  {
   "id": "mount-washburn",
   "name": "Mount Washburn via Dunraven Pass",
   "park": "Yellowstone National Park",
   "state": "WY",
   "diff": "hard",
   "photo": "../../photos/mount-washburn.jpg",
   "author": "Chris Light",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Mt_Washburn_-_Parking_to_the_east.jpg"
  },
  {
   "id": "fairy-falls-grand-prismatic",
   "name": "Fairy Falls (without Grand Prismatic Overlook)",
   "park": "Yellowstone National Park",
   "state": "WY",
   "diff": "easy",
   "photo": "../../photos/fairy-falls-grand-prismatic.jpg",
   "author": "Yellowstone National Park",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Fairy_Falls_and_pool_(31748425588).jpg"
  },
  {
   "id": "grinnell-glacier",
   "name": "Grinnell Glacier",
   "park": "Glacier National Park",
   "state": "MT",
   "diff": "hard",
   "photo": "../../photos/grinnell-glacier.jpg",
   "author": "Trougnouf (Benoit Brummer)",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Grinnell_Glacier_Overlook_at_Glacier_National_Park,_MT_(DSC_0597).jpg"
  },
  {
   "id": "glacier-highline",
   "name": "Highline Trail to Granite Park Chalet",
   "park": "Glacier National Park",
   "state": "MT",
   "diff": "moderate",
   "photo": "../../photos/glacier-highline.jpg",
   "author": "Greg Willis from Denver, CO, usa",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Highline_Trail_(4169004303).jpg"
  },
  {
   "id": "half-dome",
   "name": "Half Dome",
   "park": "Yosemite National Park",
   "state": "CA",
   "diff": "hard",
   "photo": "../../photos/half-dome.jpg",
   "author": "Diliff",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Half_Dome_from_Glacier_Point,_Yosemite_NP_-_Diliff.jpg"
  },
  {
   "id": "moro-rock",
   "name": "Moro Rock",
   "park": "Sequoia and Kings Canyon National Parks",
   "state": "CA",
   "diff": "easy",
   "photo": "../../photos/moro-rock.jpg",
   "author": "Tuxyso",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Stairs_on_Moro_Rock_with_People_2013.jpg"
  },
  {
   "id": "delicate-arch",
   "name": "Delicate Arch",
   "park": "Arches National Park",
   "state": "UT",
   "diff": "moderate",
   "photo": "../../photos/delicate-arch.jpg",
   "author": "Thomas Schoch",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:USA_Arches_NP_Delicate_Arch(1).jpg"
  },
  {
   "id": "mesa-arch",
   "name": "Mesa Arch",
   "park": "Canyonlands National Park",
   "state": "UT",
   "diff": "easy",
   "photo": "../../photos/mesa-arch.jpg",
   "author": "Thomas Wolf, www.foto-tw.de",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Mesa_Arch_Canyonlands_sunrise.jpg"
  },
  {
   "id": "navajo-loop-queens-garden",
   "name": "Navajo Loop and Queen's Garden",
   "park": "Bryce Canyon National Park",
   "state": "UT",
   "diff": "moderate",
   "photo": "../../photos/navajo-loop-queens-garden.jpg",
   "author": "Fabio Achilli from Milano, Italy",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Navajo_Loop,_Bryce_Canyon_(21223413330).jpg"
  },
  {
   "id": "skyline-trail",
   "name": "Skyline Trail",
   "park": "Mount Rainier National Park",
   "state": "WA",
   "diff": "moderate",
   "photo": "../../photos/skyline-trail.jpg",
   "author": "Roller Coaster Philosophy",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Mount_Rainier_National_Park_-_53024017635.jpg"
  },
  {
   "id": "ryan-mountain",
   "name": "Ryan Mountain",
   "park": "Joshua Tree National Park",
   "state": "CA",
   "diff": "hard",
   "photo": "../../photos/ryan-mountain.jpg",
   "author": "Joshua Tree National Park",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Ryan_Mountain_-_12489745404.jpg"
  },
  {
   "id": "emerald-lake",
   "name": "Emerald Lake",
   "park": "Rocky Mountain National Park",
   "state": "CO",
   "diff": "moderate",
   "photo": "../../photos/emerald-lake.jpg",
   "author": "dmtilley",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Emerald_Lake_-_panoramio_-_dmtilley.jpg"
  },
  {
   "id": "inspiration-point",
   "name": "Hidden Falls and Inspiration Point",
   "park": "Grand Teton National Park",
   "state": "WY",
   "diff": "moderate",
   "photo": "../../photos/inspiration-point.jpg",
   "author": "Larry D. Moore",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Inspiration_Point_Grand_Teton_National_Park_2024.jpg"
  },
  {
   "id": "cadillac-north-ridge",
   "name": "Cadillac North Ridge",
   "park": "Acadia National Park",
   "state": "ME",
   "diff": "moderate",
   "photo": "../../photos/cadillac-north-ridge.jpg",
   "author": "EgorovaSvetlana",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
   "page": "https://commons.wikimedia.org/wiki/File:Ironbound_Island_from_Cadillac_Mountain_Acadia_National_Park.jpg"
  },
  {
   "id": "alum-cave-leconte",
   "name": "Alum Cave to Mount LeConte",
   "park": "Great Smoky Mountains National Park",
   "state": "TN",
   "diff": "hard",
   "photo": "../../photos/alum-cave-leconte.jpg",
   "author": "Brian Stansberry",
   "license": "CC BY",
   "license_url": "https://creativecommons.org/licenses/by/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Alum-cave-bluffs-tn1.jpg"
  },
  {
   "id": "clingmans-dome",
   "name": "Clingmans Dome Tower",
   "park": "Great Smoky Mountains National Park",
   "state": "NC",
   "diff": "easy",
   "photo": "../../photos/clingmans-dome.jpg",
   "author": "w_lemay",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:Observation_Tower_in_Fog,_Clingmans_Dome_(Kuwahi),_Great_Smoky_Mountains_National_Park,_Swain_County,_NC_-_52393939660.jpg"
  },
  {
   "id": "anhinga-trail",
   "name": "Anhinga Trail",
   "park": "Everglades National Park",
   "state": "FL",
   "diff": "easy",
   "photo": "../../photos/anhinga-trail.jpg",
   "author": "Fredlyfish4",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Anhinga_Trail_boardwalk.JPG"
  },
  {
   "id": "zion-narrows",
   "name": "The Narrows, bottom-up",
   "park": "Zion National Park",
   "state": "UT",
   "diff": "hard",
   "photo": "../../photos/zion-narrows.jpg",
   "author": "Jon Sullivan",
   "license": "Public domain",
   "license_url": "https://creativecommons.org/publicdomain/mark/1.0/",
   "page": "https://commons.wikimedia.org/wiki/File:Zion_narrows_national_park.jpg"
  },
  {
   "id": "longs-peak",
   "name": "Longs Peak Keyhole Route",
   "park": "Rocky Mountain National Park",
   "state": "CO",
   "diff": "hard",
   "photo": "../../photos/longs-peak.jpg",
   "author": "Sirquine",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
   "page": "https://commons.wikimedia.org/wiki/File:Longs_Peak_from_the_east.jpg"
  },
  {
   "id": "general-sherman-tree",
   "name": "General Sherman Tree",
   "park": "Sequoia and Kings Canyon National Parks",
   "state": "CA",
   "diff": "easy",
   "photo": "../../photos/general-sherman-tree.jpg",
   "author": "m01229 from USA",
   "license": "CC BY-SA",
   "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
   "page": "https://commons.wikimedia.org/wiki/File:The_General_Sherman_tree_-_Sequoia_National_Park_(33241877800).jpg"
  }
 ],
 "hist_q1": {
  "temp": [
   58.7,
   45.5,
   36.0,
   32.0,
   32.7,
   35.3,
   35.3,
   43.0,
   66.0,
   52.3,
   46.0,
   39.7,
   34.3,
   69.0,
   31.3,
   30.7,
   35.7,
   46.0,
   46.0,
   81.3,
   58.7,
   38.3,
   66.0
  ],
  "smoky": [
   0.0,
   0.0,
   0.0,
   0.0,
   0.0,
   0.0,
   0.2,
   0.2,
   7.4,
   0.0,
   0.0,
   0.0,
   0.7,
   3.4,
   0.3,
   0.0,
   0.0,
   0.0,
   0.2,
   0.9,
   0.0,
   0.3,
   7.4
  ],
  "wet": [
   16.7,
   12.9,
   49.5,
   36.5,
   15.1,
   43.3,
   43.3,
   23.2,
   18.6,
   7.2,
   7.5,
   12.3,
   61.1,
   3.3,
   42.7,
   21.9,
   23.1,
   29.0,
   29.0,
   8.4,
   16.7,
   33.5,
   18.6
  ]
 },
 "count": 23,
 "parks": 17,
 "profile": {
  "name": "Half Dome",
  "points": [
   [
    0,
    1232
   ],
   [
    140,
    1238
   ],
   [
    280,
    1244
   ],
   [
    420,
    1251
   ],
   [
    560,
    1264
   ],
   [
    700,
    1278
   ],
   [
    840,
    1295
   ],
   [
    980,
    1312
   ],
   [
    1120,
    1328
   ],
   [
    1260,
    1341
   ],
   [
    1400,
    1356
   ],
   [
    1540,
    1371
   ],
   [
    1680,
    1384
   ],
   [
    1820,
    1404
   ],
   [
    1960,
    1424
   ],
   [
    2100,
    1444
   ],
   [
    2240,
    1460
   ],
   [
    2380,
    1475
   ],
   [
    2520,
    1494
   ],
   [
    2660,
    1512
   ],
   [
    2800,
    1529
   ],
   [
    2940,
    1547
   ],
   [
    3080,
    1570
   ],
   [
    3220,
    1592
   ],
   [
    3360,
    1613
   ],
   [
    3500,
    1633
   ],
   [
    3640,
    1654
   ],
   [
    3780,
    1673
   ],
   [
    3920,
    1688
   ],
   [
    4060,
    1704
   ],
   [
    4200,
    1722
   ],
   [
    4340,
    1737
   ],
   [
    4480,
    1752
   ],
   [
    4620,
    1767
   ],
   [
    4760,
    1781
   ],
   [
    4900,
    1795
   ],
   [
    5040,
    1810
   ],
   [
    5180,
    1820
   ],
   [
    5320,
    1823
   ],
   [
    5460,
    1822
   ],
   [
    5600,
    1821
   ],
   [
    5740,
    1817
   ],
   [
    5880,
    1817
   ],
   [
    6020,
    1827
   ],
   [
    6160,
    1838
   ],
   [
    6300,
    1851
   ],
   [
    6440,
    1863
   ],
   [
    6580,
    1869
   ],
   [
    6720,
    1872
   ],
   [
    6860,
    1872
   ],
   [
    7000,
    1870
   ],
   [
    7140,
    1869
   ],
   [
    7280,
    1869
   ],
   [
    7420,
    1870
   ],
   [
    7560,
    1870
   ],
   [
    7700,
    1869
   ],
   [
    7840,
    1872
   ],
   [
    7980,
    1882
   ],
   [
    8120,
    1896
   ],
   [
    8260,
    1912
   ],
   [
    8400,
    1927
   ],
   [
    8540,
    1944
   ],
   [
    8680,
    1959
   ],
   [
    8820,
    1971
   ],
   [
    8960,
    1987
   ],
   [
    9100,
    2004
   ],
   [
    9240,
    2022
   ],
   [
    9380,
    2039
   ],
   [
    9520,
    2057
   ],
   [
    9660,
    2075
   ],
   [
    9800,
    2092
   ],
   [
    9940,
    2111
   ],
   [
    10080,
    2129
   ],
   [
    10220,
    2149
   ],
   [
    10360,
    2170
   ],
   [
    10500,
    2193
   ],
   [
    10640,
    2214
   ],
   [
    10780,
    2234
   ],
   [
    10920,
    2252
   ],
   [
    11060,
    2269
   ],
   [
    11200,
    2285
   ],
   [
    11340,
    2305
   ],
   [
    11480,
    2326
   ],
   [
    11620,
    2348
   ],
   [
    11760,
    2366
   ],
   [
    11900,
    2383
   ],
   [
    12040,
    2393
   ],
   [
    12180,
    2403
   ],
   [
    12320,
    2414
   ],
   [
    12460,
    2436
   ],
   [
    12600,
    2467
   ],
   [
    12740,
    2496
   ],
   [
    12880,
    2544
   ],
   [
    13020,
    2589
   ],
   [
    13160,
    2626
   ],
   [
    13300,
    2643
   ],
   [
    13390,
    2673
   ]
  ],
  "nps_len": 13036,
  "scale": 0.971
 }
};
