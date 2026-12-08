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

const MessageType = Object.freeze ( {
  Error: 0,
  Warning: 1,
  Info: 2,
  Success: 3,
  Add: 4,
  Remove: 5
} );

const COLOR = Object.freeze ( {
  Green: '\x1b[38;2;42;168;137m',
  Red: '\x1b[38;2;194;49;39m',
  Blue: '\x1b[38;2;25;84;102m',
  Purple: '\x1b[38;2;78;81;102m',
  Yellow: '\x1b[38;2;237;180;67m',
  White: '\x1b[38;2;153;209;206m'
} );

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
  "imgId": "",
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
   printMessage( 'Get data from browndust2.com/api', MessageType.Info );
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
  printMessage( 'Recevied Data from API!', MessageType.Success );
  printMessage( 'Start parsing recevied data...', MessageType.Info );

  const bannerInfoArray = extractBannerInfo( inspectionFiltered );
  cleanBannerStrings( bannerInfoArray );
  const bannerArray = buildBannerObjects( bannerInfoArray );

  printMessage( 'Parsing of data complete!', MessageType.Success );

  addBannersToDataFile( bannerArray );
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

    const [ charName, costumeName, imgId ] = parseName( costumeString );
    bannerJSONStruct.charName = charName;
    bannerJSONStruct.costumeName = costumeName;
    bannerJSONStruct.imgId = imgId;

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
  let imgId = '';

  costumeNameArray.forEach( ( costumeNamePart, index ) => {
    costumeName += costumeNamePart;
    imgId += costumeNamePart.toLowerCase();
    if ( index === costumeNameArray.length - 1 ) {
      return;
    }
    costumeName += ' ';
    imgId += '_';
  } );

  if( DUPLICATED_COSTUME_NAMES.includes( imgId ) ) {
    imgId += `_${ charName.toLowerCase() }`;
  }

  return [ charName, costumeName, imgId ];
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
      printMessage( 'currentBanner_data.json could not be loaded properly!', MessageType.error );
      return;
    }
  }
  const pngFiles = fs.readdirSync( path.join( 'public', 'images', 'costumes' ) );
  const avifFiles = fs.readdirSync( path.join( 'public', 'images', 'avif', 'costumes' ) );

  const missingPNG = [];
  let foundMissingFile = false;
  for( const banner of bannerArray ) {
    if ( !avifFiles.includes( `${ banner.imgId }.avif` ) ) {
      foundMissingFile = true;
      printMessage( `AVIF for ${ banner.costumeName } ${ banner.charName } is missing! Was looking for ${ banner.imgId }.avif`, MessageType.Warning );
    }
    if ( !pngFiles.includes( `${ banner.imgId }.png` ) ) {
      const pngFileName = `${ banner.imgId }.png`;
      foundMissingFile = true;
      missingPNG.push( pngFileName );
      printMessage( `PNG for ${ banner.costumeName } ${ banner.charName } is missing!! Was looking for ${ pngFileName }`, MessageType.Warning );
    }
  }

  if( !foundMissingFile ) {
    printMessage( 'All needed costume files were found!', MessageType.Info );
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
      printMessage( `File "${ pngFileName }" doesnt exist in Download-Folder!`, MessageType.Error );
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

      printMessage( `Found and copied files for ${ pngFileName }!`, MessageType.Add );
      continue;
    }

    const errorMessage = `File "${ avifFileName }" still missing! magick exit code: ${ magickPngToAvif?.status }`;
    printMessage( errorMessage, MessageType.Error );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addBannersToDataFile( bannerArray ) {
  const dataJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'currentBanner_data.json' ) ) );
  for( const banner of bannerArray ) {
    if( dataJSON.banner.every( bannerData => { return banner.imgId !== bannerData.imgId } ) ) {
      dataJSON.banner.push( banner );
      printMessage( `${ banner.costumeName } ${ banner.charName } - Banner was added to currentBanner_data.json`, MessageType.Add );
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
      printMessage( `Removing ${ dataBanner.costumeName } ${ dataBanner.charName } - Banner from currentBanner_data.json! Reason: Banner Ended`, MessageType.Remove );
      dataJSON.tldr = dataJSON.tldr.filter( step => step.id !== dataBanner.imgId );
      removedBanners.push( dataBanner )
    }
    return !isDated;
  } )

  addBannersToArchive( removedBanners );
  checkForMissingImgFiles( dataJSON.banner );
  checkForArchiveRecommandations( dataJSON.banner );
  checkForDmgAttribute( dataJSON.banner );

  printMessage( 'Write parsed data to currentBanner_data.json...', MessageType.Info );
  fs.writeFileSync( path.join( 'public', 'json', 'currentBanner_data.json' ), JSON.stringify( dataJSON, null, 2 ) );
}

///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addBannersToArchive( removedBanners ) {
  if ( removedBanners.length === 0 ) {
    return;
  }

  const archiveJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'archive_data.json' ) ) );
  for ( const bannerData of removedBanners ) {
    const key = bannerData[ 'imgId' ];
    const hasArchiveKey = archiveJSON.hasOwnProperty( key );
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
    const message = `[${ key }] ${ bannerData.costumeName } ${ bannerData.charName } ${ hasArchiveKey? 'updated': 'added' }!`;
    printMessage( message, MessageType.Add );
  }
  sortBannersInArchive( archiveJSON );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkForArchiveRecommandations( bannerList ) {
  const archiveJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'archive_data.json' ) ) );
  for( const banner of bannerList ) {
    const key = banner[ 'imgId' ];
    const hasEntry = archiveJSON.hasOwnProperty( key );

    if( hasEntry && !banner[ 'pullReason' ] ) {
      banner[ 'roles' ] = archiveJSON[ key ][ 'roles' ] || [];
      banner[ 'burst' ] = archiveJSON[ key ][ 'burst' ] || false;
      banner[ 'breakpoints' ] = archiveJSON[ key ][ 'breakpoints' ] || [ [] ];
      banner[ 'pullPriority' ] = archiveJSON[ key ][ 'pullPriority' ] || '';
      banner[ 'pullReason' ] = archiveJSON[ key ][ 'pullReason' ] || '';
      banner[ 'pros' ] = archiveJSON[ key ][ 'pros' ] || [];
      banner[ 'cons' ] = archiveJSON[ key ][ 'cons' ] || [];
      const archiveMode = archiveJSON[ key ][ 'modes' ];
      if( archiveMode ) {
        banner[ 'modes' ] = archiveMode;
      }
      printMessage( `Added archive data to ${ banner[ 'costumeName' ] } ${ banner[ 'charName' ] }`, MessageType.Info );
    }
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkForDmgAttribute( bannerList ) {
  const charInfoJSON = JSON.parse( fs.readFileSync( path.join( 'public', 'json', 'char_info.json' ) ) );

  for( const banner of bannerList ) {
    const id = banner[ 'charName' ];
    const costumeId = banner[ 'costumeName' ].replaceAll( ' ', '_' );
    const hasEntry = charInfoJSON.hasOwnProperty( id );
    if( !hasEntry || banner[ 'dmgAtt' ] ) {
      continue;
    } else if( hasEntry && !charInfoJSON[ id ][ 'costumes' ].includes( costumeId ) ) {
      printMessage( `Found ${ id } in char_info.json but character does not have "${ banner[ 'costumeName' ] }" costume!`, MessageType.Warning );
      continue;
    }
    const foundDmgAttribute = charInfoJSON[ id ][ 'dmgAtt' ];
    banner[ 'dmgAtt' ] = foundDmgAttribute;
    printMessage( `Updated dmgAtt of "${ banner[ 'costumeName' ] } ${ banner[ 'charName' ] }" to "${ foundDmgAttribute }"`, MessageType.Info );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function formatRecs() {
  printMessage( 'Loading currentBanner_data.json', MessageType.Info );
  const filePath = path.join( 'public', 'json', 'currentBanner_data.json' );
  const dataJSON = JSON.parse( fs.readFileSync( filePath ) );

  printMessage( 'currentBanner_data.json formated!', MessageType.Success );
  printMessage( 'Write currentBanner_data.json', MessageType.Info );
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

  printMessage( 'Write archiveJson to archive_data.json...', MessageType.Info );
  fs.writeFileSync( path.join( 'public', 'json', 'archive_data.json' ), JSON.stringify( orderedArchiveJSON, null, 2 ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function printMessage( message, messageType = null ) {
  if( messageType === null ) {
    printMessage( "No MessageType defined in function call!", MessageType.Error );
    return;
  }

  let color = '';
  let prefix = '';
  switch( messageType ) {
    case MessageType.Error:
      color =  COLOR.Red;
      prefix = "ERROR";
      break;
    case MessageType.Warning:
      color =  COLOR.Yellow;
      prefix = "WARNING";
      break;
    case MessageType.Info:
      color =  COLOR.White;
      prefix = "INFO";
      break;
    case MessageType.Success:
      color =  COLOR.Green;
      prefix = "SUCCESS";
      break;
    case MessageType.Add:
      color =  COLOR.Blue;
      prefix = "ADD";
      break;
    case MessageType.Remove:
      color =  COLOR.Purple;
      prefix = "REMOVE";
      break;
    default:
      printMessage( `Unknown MessageType "${ messageType }"!`, MessageType.Error );
      break;
  }

  const fullMessage = `[${ prefix }] ${ message }`;
  console.log( colorString( fullMessage, color ) );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function colorString( str, color ) {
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
        printMessage( `Parameter "${ args[ 2 ] }" is unknown!`, MessageType.Error );
        showHelp();
        return;
    }
  } else if( args.length === 2 ) {
    init_scraper();
    return;
  } else {
    printMessage( `[Error] Number of parameter is to high!`, MessageType.Error );
    showHelp();
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

main();