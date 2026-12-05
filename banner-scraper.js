const fs = require( 'fs' );
const os = require( 'os' );
const { spawnSync } = require( 'child_process' );
const path = require( 'path' );

const WANTED_SUBJECT_TITLES = [
  'notice of live update',
  'routine maintenance and update',
];

const ONE_DAY_IN_MS = 86400000;
const NEWS_LOOKBACK_DAYS = 30;
const LOOKBACK_DAYS_IN_MS = NEWS_LOOKBACK_DAYS * ONE_DAY_IN_MS;

const COLORS = {
  GREEN: '\x1b[32m',
  RED: '\x1b[31m',
  PURPLE: '\x1b[35m',
  YELLOW: '\x1b[33m',
  MINT: '\x1b[38;5;6m'
};

const DUPLICATED_COSTUME_NAMES = [
  'pool_party',
  'new_hire',
  'comeback_idol',
  'b-rank_idol',
  'apostle',
  'beach_vacation'
];

const BANNER_JSON_BLANC = {
  "charName": "",
  "dmgAtt": "",
  "costumeName": "",
  "roles": [],
  "imgName": "",
  "burst": true,
  "startDate": "",
  "endDate": "",
  "breakpoints": [
    []
  ],
  "pullPriority": "",
  "pullReason": "",
  "pros": [],
  "cons": [],
  "modes": {
    "gr": "",
    "fh": "",
    "ln": "",
    "tos": "",
    "mw": "",
    "gc": "",
    "gen": ""
  }
};

const MULTIPART_CHAR_NAME = [
  'Sacred Justia',
  'High Elf Archer',
  'Sword Maiden',
  'Tenka Izumo',
  'Ren Yamashiro'
];


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

async function init_scraper() {
  console.log( '[INFO] Get data from browndust2.com/api' );
  const res = await fetch( 'https://webapi.browndust2.com/api/notices?locale=en-us&category=inspection' );
  if( !res.ok ) {
    throw Error( makeStrColored( '[ERROR] Could not get data from browndust2.com/api!', COLORS.RED ) );
  }
  const jsonData = await res.json();
  const inspections = jsonData.items;

  if ( !inspections ) {
    console.error( 'No data from API-Call' );
    return;
  }

  const inspectionFiltered = await filterInspection( inspections );
  console.log( '[INFO] Got Data! Start Parsing...' );

  const bannerInfoArray = extractBannerInfo( inspectionFiltered );
  cleanBannerStrings( bannerInfoArray );
  const bannerArray = buildBannerObjects( bannerInfoArray );

  console.log( makeStrColored( '[INFO] Parsing complete! Write data to file...', COLORS.GREEN ) );

  addBannersToDataFile( bannerArray );

  console.log( makeStrColored( '[INFO] DONE', COLORS.MINT ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

async function filterInspection( inspections ) {
  const contentUrls = [];

  for( const inspection of inspections ) {
    if ( !checkSubject( inspection.subject ) ) {
      continue;
    }
    if ( !checkRelevanceOfNews( inspection.publishedAt ) ) {
      break;
    }

    contentUrls.push( `https://webapi.browndust2.com/api/notices/${ inspection.id }?locale=en-us` );
  }

  return await Promise.all( contentUrls.map( async url => {
    const response = await fetch( url );
    return response.json();
  } ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkSubject( subject ) {
  subject = subject.toLowerCase();
  if ( subject.includes( 'routine maintenance and update complete' ) ) { //No banner info is in those news
    return false;
  }

  const isWantedSubject = WANTED_SUBJECT_TITLES.some( partOfTitle => subject.includes( partOfTitle ) );
  return isWantedSubject;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkRelevanceOfNews( newsPublishDateString ) {
  const newsPublishDateTime = new Date( newsPublishDateString ).getTime();
  const currentDateAsTime = new Date().getTime();

  return newsPublishDateTime >= currentDateAsTime - LOOKBACK_DAYS_IN_MS;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function extractBannerInfo( inspectionArray ) {
  const filter = /[\w\s\-]*costume\s*:[\w\s,:]*(\(utc\))?\s*[-~]+[\w\s,:]+(\(utc\))?/gmi; //v2
  const bannerInfoArray = [];

  for( const inspection of inspectionArray ) {
    const filteredSections = filterSections( inspection.contentHtml, filter );
    const filteredSectionsWithPublishDate = filteredSections.map( section => {
      return {
        bannerString: section,
        publishDate: inspection.publishedAt
      }
    } );
    bannerInfoArray.push( ...filteredSectionsWithPublishDate );
  }
  // console.log( bannerInfoArray )
  return bannerInfoArray;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function filterSections( inspection, regexFilter ) {
  const bannerArray = [];
  const sectionParts = [];
  inspection.split( '<div>' ).forEach( chunk => {
    const parts = chunk.split( '<br>' );
    sectionParts.push( ...parts );
  } );

  for ( const sectionPart of sectionParts ) {
    const matchFounds = sectionPart.match( regexFilter );
    if ( matchFounds ) {
      bannerArray.push( ...matchFounds );
    }
  }

  return bannerArray;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function cleanBannerStrings( bannerInfoArray ) {
  const removeList = [ 'After', 'after', 'the', 'Maintenance', 'maintenance', 'Before', 'before', '(UTC)' ];

  for( let i = 0; i < bannerInfoArray.length; i++ ) {
    let bannerString = bannerInfoArray[ i ].bannerString;

    if( bannerString.indexOf( '~' ) !== -1 ) {
      // niche case: startDate ~ endDate
      bannerString = bannerString.replace( '~', '-' );
    }

    for( const removeString of removeList ) {
      bannerString = bannerString.replaceAll( removeString, '' );
    }
    bannerInfoArray[ i ].bannerString = bannerString.trim();
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function buildBannerObjects( bannerInfoArray ) {
  const bannerArray = [];

  for( const bannerInfo of bannerInfoArray ) {
    const [ costumeString, dateString ] = bannerInfo.bannerString.split( /costume\s*:\s*/i, 2 ).map( s => s.trim() );
    const [ startDate, endDate ] = parseDateString( dateString, new Date( bannerInfo.publishDate ) );

    if ( new Date( endDate ).getTime() - new Date().getTime() < 0 ) {
      continue;
    }

    const bannerJSONStruct = structuredClone( BANNER_JSON_BLANC );

    bannerJSONStruct.startDate = startDate;
    bannerJSONStruct.endDate = endDate;

    const [ charName, costumeName, imgName ] = parseName( costumeString );
    bannerJSONStruct.charName = charName;
    bannerJSONStruct.costumeName = costumeName;
    bannerJSONStruct.imgName = imgName;

    bannerArray.push( bannerJSONStruct );
  };

 return bannerArray;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function parseName( costumeString ) {
  let multiPartName = null;
  MULTIPART_CHAR_NAME.some( name => {
    const isIncluded = costumeString.includes( name );
    if( isIncluded ) {
      multiPartName = name;
      return true;
    }
    return false;
  } );
  const costumeStringArray = costumeString.split( ' ' ).map( s => s.trim() );
  let costumeNameArray = [];
  let charName = '';

  if( !multiPartName ) {
    costumeNameArray = costumeStringArray.slice( 0, -1 );
    charName = costumeStringArray.at( -1 );
  } else {
    const nLastIndex = -1 * multiPartName.split( ' ' ).length;
    costumeNameArray = costumeStringArray.slice( 0, nLastIndex );
    charName = multiPartName;
  }

  let costumeName = '';
  let imgName = '';

  costumeNameArray.forEach( ( costumeNamePart, index ) => {
    costumeName += costumeNamePart;
    imgName += costumeNamePart.toLowerCase();
    if ( index === costumeNameArray.length - 1 ) {
      return;
    }
    costumeName += ' ';
    imgName += '_';
  } );

  imgName = checkForDulicateCostumeNames( imgName, charName );

  return [ charName, costumeName, imgName ];
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkForDulicateCostumeNames( imgName, charName ) {
  if( DUPLICATED_COSTUME_NAMES.includes( imgName ) ) {
    return `${ imgName }_${ charName.toLowerCase() }`;
  }
  return imgName;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function parseDateString( dateString, publishDate ) {
  const cleanedString = removeOrdinals( dateString );
  let [ start, end ] = cleanedString.split( '-' );

  if( !( start.indexOf( 'AM' ) > -1 ) ) {
    start += ', 4:30 AM'
  } else if ( start.indexOf( '0AM' ) > -1 ) {
    start = start.replace( '0AM', '0 AM' );
  }
  if ( start.match( /12\s+AM/g ) ) {
    start = start.replace( /12\s+AM/g, '12:00' );
  }

  if ( end.indexOf( 'AM' ) > -1 ) {
    end = end.replace( 'AM', 'PM' );
  } else if( !( end.indexOf( 'PM' ) > -1 ) ) {
    end += ', 11:50 PM'
  } else if( end.indexOf( '9PM' ) > -1 ) {
    end = end.replace( '9PM', '9 PM' );
  }
  if( end.indexOf( '11:59' ) > -1 ) {
    end = end.replace( '11:59', '11:59:59' );
  } else if ( end.indexOf( '23:59' ) > -1 ) {
    end = end.replace( '23:59', '11:59:59' );
  }

  let startDate = new Date( `${ start.trim() } UTC` );
  let endDate = new Date( `${ end.trim() } UTC` );
  startDate = checkYear( startDate, start, publishDate );
  endDate = checkYear( endDate, end, publishDate );

  if ( startDate.getUTCHours() === 4 ) {
    startDate = new Date( startDate.getTime() + 86400000 );
  }

  return [ startDate.toISOString(), endDate.toISOString() ];
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function removeOrdinals( dateString ) {
  return dateString.replaceAll( /(\d+)(st|nd|rd|th)/g, "$1" )
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkYear( date, dateString,  publishDate ) {
  let year = 0
  const dateMonth = date.getMonth();
  const dateYear = date.getFullYear();
  const publishMonth = publishDate.getMonth();
  const publishYear = publishDate.getFullYear();
  //banner starts in jan but no year was included in the dateString
  //so fixing default behaivour from just inserting publishYear
  if( dateMonth === 0 & publishMonth === 11 && dateYear - 1 !== publishYear ) {
    year = publishYear + 1;
  //if no year was in the dateString the default year in those string will be then 2001
  //check if thats the case and correct to publishYear
  //April 7, 12:00 AM --> 2001-04-07.....
  } else if ( dateYear < publishYear - 5 ) {
    year = publishYear;
  } else {
    return date;
  }
  return new Date( `${ dateString.trim() } ${ year } UTC` );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkForMissingImgFiles( bannerArray = null ) {
  if( !bannerArray ) {
    const recFileData = fs.readFileSync( path.join( 'public', 'json', 'currentBanner_data.json' ) );
    bannerArray = ( JSON.parse( recFileData ) ).banner;
    if( !bannerArray ) {
      console.log( makeStrColored( '[Error] currentBanner_data.json could not be loaded properly!' ) );
      return;
    }
  }
  const pngFiles = fs.readdirSync( path.join( 'public', 'images', 'costumes' ) );
  const avifFiles = fs.readdirSync( path.join( 'public', 'images', 'avif', 'costumes' ) );

  const missingPNG = [];
  for( const banner of bannerArray ) {
    if ( !avifFiles.includes( `${ banner.imgName }.avif` ) ) {
      console.log( makeStrColored( `AVIF for ${ banner.costumeName } ${ banner.charName } is missing! Was looking for ${ banner.imgName }.avif`, COLORS.RED ) );
    }
    if ( !pngFiles.includes( `${ banner.imgName }.png` ) ) {
      const pngFileName = `${ banner.imgName }.png`;
      missingPNG.push( pngFileName );
      console.log( makeStrColored( `PNG for ${ banner.costumeName } ${ banner.charName } is missing!! Was looking for ${ pngFileName }`, COLORS.RED ) );
    }
  }
  return missingPNG;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function copyCostumeFiles( missingPngFileNames ) {
  const pngTargetPath = path.join( 'public', 'images', 'costumes' );
  const avifTargetPath = path.join( 'public', 'images', 'avif', 'costumes' );
  const pngSourcePath = path.join( os.homedir(), 'Downloads' );

  for( const pngFileName of missingPngFileNames ) {
    const pngFilePath = path.join( pngSourcePath, pngFileName );
    if( !fs.existsSync( pngFilePath ) ) {
      console.log( makeStrColored( `[ERROR] File "${ pngFileName }" doesnt exist in Download-Folder!`, COLORS.RED ) );
      continue;
    }

    const avifFileName = pngFileName.replace( '.png', '.avif' );
    const avifFilePath = path.join( pngSourcePath, avifFileName );
    const magickPngToAvif = spawnSync( 'magick', [ pngFilePath, avifFilePath ] );

    if( magickPngToAvif.status === 0 && fs.existsSync( avifFilePath ) ) {

      const avifFileTargetPath = path.join( avifTargetPath, avifFileName );
      fs.renameSync( avifFilePath, avifFileTargetPath );

      const pngFileTargetPath = path.join( pngTargetPath, pngFileName );
      fs.renameSync( pngFilePath, pngFileTargetPath );

      console.log( makeStrColored( '[INFO] Missing Files found and copied!', COLORS.GREEN ) );
      return;
    }

    const errorMessage = `[ERROR] File "${ avifFileName }" still missing! magick exit code: ${ magickPngToAvif?.status }`;
    console.log( makeStrColored( errorMessage, COLORS.RED ) );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addBannersToDataFile( bannerArray ) {
  const dataJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'currentBanner_data.json' ) ) );
  for( const banner of bannerArray ) {
    if( dataJSON.banner.every( dataBanner => { return banner.imgName !== dataBanner.imgName } ) ) {
      dataJSON.banner.push( banner );
      console.log( makeStrColored( `${ banner.costumeName } ${ banner.charName } - Banner was added to currentBanner_data.json`, COLORS.PURPLE ) );
    }
  }

  dataJSON.banner.sort( ( a, b ) => {
    if ( a.prio > 0 ) {
      return -1;
    }
    if ( !a.prio ) {
      return 1;
    }
    if ( a.startDate === b.startDate ) {
      return a.charName.localeCompare( b.charName );
    }
    return new Date( a.startDate ).getTime() - new Date( b.startDate ).getTime();
  } );

  const removedBanners = [];
  dataJSON.banner = dataJSON.banner.filter( dataBanner => {
    const isDated = new Date( dataBanner.endDate ).getTime() - new Date().getTime() < 0;
    if ( isDated ) {
      console.log( makeStrColored( `Removing ${ dataBanner.costumeName } ${ dataBanner.charName } - Banner from currentBanner_data.json! Reason: Banner Ended`, COLORS.YELLOW ) );
      dataJSON.tldr = dataJSON.tldr.filter( step => step.id !== dataBanner.imgName );
      removedBanners.push( dataBanner )
    }
    return !isDated;
  } )

  addBannersToArchive( removedBanners );
  checkForMissingImgFiles( dataJSON.banner );
  fs.writeFileSync( path.join( 'public', 'json', 'currentBanner_data.json' ), JSON.stringify( dataJSON, null, 2 ) );
}

///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addBannersToArchive( removedBanners ) {
  if ( removedBanners.length === 0 ) {
    return;
  }

  const archiveJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'archive_data.json' ) ) );
  for ( const bannerData of removedBanners ) {
    const key = bannerData[ 'imgName' ];
    archiveJSON[ key ] = {
      "roles": bannerData[ 'roles' ],
      "burst": bannerData[ 'burst' ],
      "startDate": bannerData[ 'startDate' ],
      "endDate": bannerData[ 'endDate' ],
      "breakpoints": bannerData[ 'breakpoints' ],
      "pullPriority": bannerData[ 'pullPriority' ],
      "pullReason": bannerData[ 'pullReason' ],
      "pros": bannerData[ 'pros' ],
      "cons": bannerData[ 'cons' ],
      "modes": bannerData[ 'modes' ]
    };
  }
  sortBannersInArchive( archiveJSON );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function formatRecs() {
  const filePath = path.join( 'public', 'json', 'currentBanner_data.json' );
  const dataJSON = JSON.parse( fs.readFileSync( filePath ) );
  fs.writeFileSync( filePath, JSON.stringify( dataJSON, null, 2 ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function sortBannersInArchive( archiveJSON = null ) {
  if( !archiveJSON ) {
    archiveJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'archive_data.json' ) ) );
  }

  const orderedArchiveJSON = Object.keys( archiveJSON ).sort().reduce( ( orderedObject, key ) => {
    orderedObject[ key ] = archiveJSON[ key ];
    return orderedObject;
  }, {} );

  fs.writeFileSync( path.join( 'public', 'json', 'archive_data.json' ), JSON.stringify( orderedArchiveJSON, null, 2 ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function makeStrColored( str, color ) {
  return `${ color }${ str }\x1b[0m`;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function showHelp() {
  let helpString = 'node .\\banner-scraper.js\n';
  helpString += 'init the banner-scraper\n\n';
  helpString += 'node .\\banner-scraper.js [ARGUMENT]\n';
  helpString += 'ARGUMENT-OPTIONS:\n';
  helpString += '\t--format-archive     | --fa  : Format archive_data.json\n';
  helpString += '\t--format-recs        | --fr  : Format currentBanner_data.json\n';
  helpString += '\t--copy-costume-file  | --ccf : Check missing costume image files and copy them\n';
  helpString += '\t--help               | --h   : Show help';
  console.log( helpString );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function main() {
  const args = process.argv;
  if( args.length === 3 ) {
    switch( args[ 2 ] ) {
      case '--format-archive':
      case '--fa':
        sortBannersInArchive();
        break;
      case '--format-recs':
      case '--fr':
        formatRecs();
        break;
      case '--copy-costume-file':
      case '--ccf':
        copyCostumeFiles( checkForMissingImgFiles() );
        break;
      case '--help':
      case '--h':
        showHelp();
        break;
      default:
        console.log( makeStrColored( `[Error] Parameter "${ args[ 2 ] }" is unknown!`, COLORS.RED ) );
        showHelp();
        return;
    }
  } else if( args.length === 2 ) {
    init_scraper();
    return;
  } else {
    console.log( makeStrColored( `[Error] Number of parameter is to high!`, COLORS.RED ) );
    showHelp();
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

main();