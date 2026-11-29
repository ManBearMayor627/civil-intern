import type { SubDiscipline } from '@shared/types'
import structural from '@/assets/disciplines/structural.webp'
import geotechnical from '@/assets/disciplines/geotechnical.webp'
import transportation from '@/assets/disciplines/transportation.webp'
import waterResources from '@/assets/disciplines/water-resources.webp'
import constructionManagement from '@/assets/disciplines/construction-management.webp'
import landDevelopment from '@/assets/disciplines/land-development.webp'
import surveying from '@/assets/disciplines/surveying.webp'

/**
 * Picture and plain-language guide for each civil sub-discipline, for students who haven't
 * worked out yet which area suits them. General descriptions of the field, not claims about
 * any one employer.
 */
export interface DisciplineGuide {
  image: string
  /** One line for tiles and the page summary. */
  tagline: string
  whatItIs: string
  internWork: string[]
  software: string[]
  goodFitIf: string
  /** Typical employers, so students know where to look. */
  employers: string
}

export const DISCIPLINE_GUIDE: Record<SubDiscipline, DisciplineGuide> = {
  Structural: {
    image: structural,
    tagline: 'Make sure buildings, bridges and towers stand up safely.',
    whatItIs:
      'Structural engineers design the frames that carry loads: beams, columns, foundations and connections in steel, concrete, timber and masonry. They check that a structure resists gravity, wind and earthquakes, and they produce the drawings and calculations a contractor builds from.',
    internWork: [
      'Run load calculations and check beam and column sizes under a senior engineer',
      'Build and check analysis models of buildings or bridges',
      'Mark up and update structural drawings in Revit or AutoCAD',
      'Visit sites to observe construction and document what was built',
      'Review shop drawings from steel fabricators and contractors'
    ],
    software: ['ETABS', 'SAP2000', 'RISA', 'Revit', 'AutoCAD', 'Excel / Mathcad'],
    goodFitIf: 'You liked statics and mechanics of materials and enjoy precise, detailed problem-solving.',
    employers: 'Building design firms, bridge and transportation consultants, steel fabricators, government DOTs.'
  },
  Geotechnical: {
    image: geotechnical,
    tagline: 'Understand the soil and rock everything is built on.',
    whatItIs:
      'Geotechnical engineers study the ground: how strong it is, how much it will settle and how water moves through it. They design foundations, retaining walls, slopes and earthworks, and their soil reports shape almost every other civil project.',
    internWork: [
      'Log soil borings in the field alongside a drill rig',
      'Run lab tests on soil samples (moisture, gradation, Atterberg limits, compaction)',
      'Observe foundation installation and earthwork compaction on site',
      'Help put together boring logs and geotechnical reports',
      'Do simple bearing capacity and settlement calculations'
    ],
    software: ['gINT', 'Slide / RocScience', 'LPILE', 'PLAXIS', 'AutoCAD', 'Excel'],
    goodFitIf: 'You want a mix of fieldwork, lab work and analysis, and don’t mind getting muddy.',
    employers: 'Geotechnical consultants, testing and inspection firms, foundation contractors, DOTs.'
  },
  'Transportation & Traffic': {
    image: transportation,
    tagline: 'Plan and design roads, intersections, transit and bike networks.',
    whatItIs:
      'Transportation engineers plan, design and operate the ways people and goods move: highways, local streets, intersections, transit, airports, bike lanes and sidewalks. Traffic engineering focuses on safety and flow, such as signal timing, capacity and crash analysis.',
    internWork: [
      'Collect and count traffic data in the field or from video',
      'Help model intersections and corridors for traffic studies',
      'Draft roadway plans, profiles and signing and striping layouts in Civil 3D or MicroStation',
      'Prepare exhibits and quantities for design submittals',
      'Support safety studies and public meetings'
    ],
    software: ['Civil 3D', 'MicroStation / OpenRoads', 'Synchro', 'VISSIM', 'HCS', 'GIS'],
    goodFitIf: 'You like seeing your work used by the public every day and enjoy data and design together.',
    employers: 'State DOTs, city and county public works, transportation consultants, transit agencies.'
  },
  'Water Resources & Environmental': {
    image: waterResources,
    tagline: 'Manage stormwater, rivers, drinking water and wastewater.',
    whatItIs:
      'Water resources engineers work with water above and below ground: stormwater systems, flood studies, rivers, dams, and drinking water and wastewater networks. Environmental engineers focus on treatment, cleanup and protecting air, water and soil.',
    internWork: [
      'Help size storm sewers, culverts and detention ponds',
      'Build or update hydrologic and hydraulic models',
      'Collect water samples or inspect treatment plants and outfalls',
      'Map drainage areas and utilities in GIS',
      'Help write permit applications and environmental reports'
    ],
    software: ['HEC-RAS', 'HEC-HMS', 'EPA SWMM', 'WaterCAD / StormCAD', 'ArcGIS', 'Civil 3D'],
    goodFitIf: 'You enjoyed fluid mechanics or hydrology and want work tied to public health and the environment.',
    employers: 'Water and environmental consultants, utilities, municipalities, EPA and state agencies.'
  },
  'Construction Management': {
    image: constructionManagement,
    tagline: 'Turn designs into finished projects on time and on budget.',
    whatItIs:
      'Construction managers and project engineers run the building of a project: schedules, costs, subcontractors, materials, quality and safety. They are the link between the design team’s drawings and the crews in the field.',
    internWork: [
      'Track requests for information (RFIs) and submittals between the field and designers',
      'Help update project schedules and cost reports',
      'Do quantity take-offs and support estimates and bids',
      'Walk the site daily, take progress photos and write daily reports',
      'Join safety meetings and quality inspections'
    ],
    software: ['Procore', 'Primavera P6', 'Microsoft Project', 'Bluebeam', 'Excel', 'PlanGrid'],
    goodFitIf: 'You like being on site, working with people and keeping many moving parts organized.',
    employers: 'General contractors, construction managers, owners’ representatives, DOT construction offices.'
  },
  'Land Development / Site Civil': {
    image: landDevelopment,
    tagline: 'Lay out the site around buildings: grading, utilities, parking and drainage.',
    whatItIs:
      'Site civil engineers design everything on a property outside the building: grading, parking lots, driveways, water and sewer connections and stormwater. They guide projects like housing, retail, schools and warehouses through local permits and approvals.',
    internWork: [
      'Draft grading, utility and site layout plans in Civil 3D',
      'Help design storm drainage and detention for a site',
      'Prepare plan sheets and exhibits for city submittals',
      'Check plans against zoning and local codes',
      'Visit sites to verify existing conditions'
    ],
    software: ['Civil 3D', 'AutoCAD', 'Bluebeam', 'HydroCAD', 'GIS'],
    goodFitIf: 'You like design work with quick turnaround and seeing projects get built within a year or two.',
    employers: 'Land development and site civil consultants, developers, homebuilders, municipalities.'
  },
  'Surveying & Geomatics': {
    image: surveying,
    tagline: 'Measure and map the land precisely so everything else can be designed.',
    whatItIs:
      'Surveyors measure the land, buildings and boundaries, and turn those measurements into maps and digital models. Every design starts from their data, and construction depends on their stakeout. Geomatics adds GPS, laser scanning, drones and GIS.',
    internWork: [
      'Run total stations and GPS receivers as part of a field crew',
      'Stake out building corners, grades and utilities for construction',
      'Process field data and draft topographic and boundary surveys',
      'Help with drone or laser-scan data processing',
      'Research property records and plats'
    ],
    software: ['Trimble Business Center', 'Civil 3D', 'AutoCAD', 'Carlson', 'ArcGIS', 'drone mapping tools'],
    goodFitIf: 'You enjoy working outdoors with high-tech instruments and care about precision.',
    employers: 'Surveying firms, civil consultants with survey groups, DOTs, contractors.'
  }
}
