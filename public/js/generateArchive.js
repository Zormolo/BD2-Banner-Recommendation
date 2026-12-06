function createBannerList( characterData, archiveRecommandedData, dmgAttributMapping ) {
  const bannerList = [];

  for ( const charName of Object.keys( characterData ) ) {
    const charInfo = characterData[ charName ];

    for ( const costumeName of charInfo?.costumes ) {
      const imgNameOptions = [
        costumeName.toLowerCase(),
        `${ costumeName.toLowerCase() }_${ charName.toLowerCase() }`
      ];
      const imgId = imgNameOptions.find( name => archiveRecommandedData[ name ] ?? '' );
      const recommendationData = archiveRecommandedData[ imgId ] || null;

      if ( !recommendationData ) {
        continue;
      }
      delete archiveRecommandedData[ imgId ];

      const dmgAttribute = dmgAttributMapping[ charInfo?.dmgAtt ] || null;
      if( !dmgAttribute ) {
        console.error( `${ costumeName } ${ charName } does not have a dmgAttribute!` );
      }

      const burst = recommendationData?.burst || false;
      delete recommendationData?.burst;

      const bannerData = {
        charName: charName.replaceAll( '_', ' ' ),
        costumeName: costumeName.replaceAll( '_', ' ' ),
        element: dmgAttribute?.element || 'neutral',
        dmgType: dmgAttribute?.dmgType || 'None',
        burst: burst,
        recommendationData: recommendationData || null,
        imgId: imgId
      };

      bannerList.push( bannerData );
    }

  }

  if ( archiveRecommandedData.length > 0 ) {
    console.error( 'Could not find matching ids for the following recommandations:' );
    console.error( archiveRecommandedData );
  }
  return bannerList;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createCostumeRecommandationCards( bannerList, utils ) {
  /** @type { HTMLDivElement } */
  const container = document.getElementById( 'main-container' );

  /** @type { HTMLTemplateElement } */
  const template = document.querySelector( 'template' );
  if ( !template ) {
    throw Error( 'Query could not find template element!' );
  }

  const tabNames = [ 'basic', 'pac', 'mode' ];

  const costumeRoles = utils[ 'costumeRoles' ];
  const pullPriorityMap = utils[ 'pullPriority' ];
  const modeArray = [ 'gr', 'fh', 'ln', 'tos', 'mw', 'gc', 'gen' ];
  const modeRatings = utils[ 'modeRatings' ];
 
  for ( const bannerData of bannerList ) {
    const costumeCard = template.content.cloneNode( true );

    const [ charName, costumeName, element, dmgType, burst, recommendationData, imgId ] = Object.values( bannerData );
    if ( !recommendationData ) {
      console.error( `No recommandation for ${ costumeName } ${ charName } found!` );
      continue;
    }

    const section = costumeCard.querySelector( '[ data-char-banner-card ]' );
    section.setAttribute( 'id', imgId );
    section.removeAttribute( 'data-char-banner-card' );

    //Tabs
    createTabs( costumeCard, tabNames, imgId );

    //Basic Info
    const costumeImgAvif = costumeCard.querySelector( '[ data-costume-image-avif ]' );
    costumeImgAvif.srcset = `./public/images/avif/costumes/${ imgId || 'nightmare_bunny' }.avif`;
    costumeImgAvif.removeAttribute( 'data-costume-image-avif' );
    /** @type { HTMLImageElement } */
    const costumeImg = costumeCard.querySelector( '[ data-costume-image ]' );
    costumeImg.src = `./public/images/costumes/${ imgId || 'nightmare_bunny' }.png`;
    costumeImg.alt = imgId;
    costumeImg.title = costumeName;
    costumeImg.fetchPriority = 'high';
    costumeImg.removeAttribute( 'data-costume-image' );

    const cardTitle = costumeCard.querySelector( '[ data-banner-name ]' );
    const title = document.createElement( 'h1' );
    title.textContent = `${ costumeName } ${ charName }`;
    cardTitle.appendChild( title );
    cardTitle.removeAttribute( 'data-banner-name' );

    const roleLine = costumeCard.querySelector( '[ data-role ]' );
    createRoleBadges( roleLine, costumeRoles, recommendationData?.roles );
    roleLine.removeAttribute( 'data-role' );

    const elementAvif = costumeCard.querySelector( '[ data-element-avif ]' );
    elementAvif.srcset = `./public/images/avif/${ element }.avif`;
    elementAvif.removeAttribute( 'data-element-avif' );
    const elementPng = costumeCard.querySelector( '[ data-element-png ]' );
    elementPng.src = `./public/images/${ element }.png`;
    elementPng.alt = element;
    elementPng.title = element;
    elementPng.removeAttribute( 'data-element-png' );

    const dmgTypeLine = costumeCard.querySelector( '[ data-dmg-type ]' );
    const dmgTypeText = document.createTextNode( dmgType );
    dmgTypeLine.appendChild( dmgTypeText );
    dmgTypeLine.classList.add( `text-${ dmgType.toLowerCase() }` );
    dmgTypeLine.removeAttribute( 'data-dmg-type' );

    const burstStatusName = burst? 'burst': 'no_burst';
    const burstStatusAvif = costumeCard.querySelector( '[ data-burst-png ]' );
    burstStatusAvif.srcset = `./public/images/avif/${ burstStatusName }.avif`;
    burstStatusAvif.removeAttribute( 'data-burst-avif' );
    const burstStatusPng = costumeCard.querySelector( '[ data-burst-png ]' );
    burstStatusPng.src = `./public/images/${ burstStatusName }.png`;
    burstStatusPng.alt = burstStatusName;
    burstStatusPng.title = burstStatusName.replace( '_', ' ' );
    burstStatusPng.removeAttribute( 'data-burst-png' );

    const startDate = new Date( Date.parse( recommendationData?.startDate ) );
    const endDate = new Date( Date.parse( recommendationData?.endDate ) );
    const periodeLine = costumeCard.querySelector( '[ data-banner-periode ]' );
    const periodeText = document.createTextNode( getBannerPeriodeLocalDateString( startDate, endDate ) );
    periodeLine.appendChild( periodeText );
    periodeLine.removeAttribute( 'data-banner-periode' );

    const breakpointsContainer = costumeCard.querySelector( '[ data-breakpoints ]' );
    createBreakpoints( breakpointsContainer, recommendationData?.breakpoints );
    breakpointsContainer.removeAttribute( 'data-breakpoints' );

    const pullRec = costumeCard.querySelector( '[ data-pull-rec ]' );
    createPullRecommendation( pullRec, pullPriorityMap, recommendationData?.pullPriority, recommendationData?.pullReason );
    pullRec.removeAttribute( 'data-pull-rec' );

    //Pros and Cons
    const pros = costumeCard.querySelector( '[ data-pros ]' );
    addListElements( pros, recommendationData?.pros );
    pros.removeAttribute( 'data-pros' );

    const cons = costumeCard.querySelector( '[ data-cons ]' );
    addListElements( cons, recommendationData?.cons );
    cons.removeAttribute( 'data-cons' );

    //Modes
    const costumeModeRatings = recommendationData?.modes;
    fillModeRatingTable( costumeCard, modeArray, modeRatings, costumeModeRatings, imgId );

    container.appendChild( costumeCard );
  }

  template.remove();
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createTabs( costumeCard, tabNames, imgId ) {
  for ( const tabName of tabNames ) {
    const tab = costumeCard.querySelector( `[ data-${ tabName }-tab ]` );
    tab.dataset.bsTarget = `#${ tabName }_${ imgId }`;
    tab.removeAttribute( `data-${ tabName }-tab` );
    const tabContent = costumeCard.querySelector( `#${ tabName }` );
    tabContent.id = `${ tabName }_${ imgId }`;
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createRoleBadges( container, roleArray, roles ) {
  for ( const role of roleArray ) {
    if ( !roles.includes( role ) ) {
      continue;
    }
    const badge = document.createElement( 'span' );
    badge.classList.add( 'badge', 'bg-secondary-subtle', 'me-1', 'p-2' );
    badge.textContent = role;
    container.append( badge );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function getBannerPeriodeLocalDateString( start, end ) {
  return `${ start.toLocaleDateString() } ${ String.fromCharCode( 8212 ) } ${ end.toLocaleDateString() }`;
}

///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createBreakpoints( container, breakpoints ) {
  for( const [ dupe, comment ] of breakpoints ) {
    const listElement = document.createElement( 'li' );
    listElement.classList.add( 'list-group-item' );

    const listContainer = document.createElement( 'div' );
    listContainer.classList.add( 'container-fluid' );

    const row = document.createElement( 'div' );
    row.classList.add( 'row', 'flex-row' );

    const pictureCol = document.createElement( 'div' );
    pictureCol.classList.add( 'col-auto', 'px-0', 'align-content-center' );
    const picture = document.createElement( 'picture' );
    picture.classList.add( 'pe-2' );

    const source = document.createElement( 'source' );
    source.srcset = `./public/images/avif/${ dupe }.avif`;
    source.type = 'image/avif';

    const dupeImg = document.createElement( 'img' );
    dupeImg.src = `./public/images/${ dupe }.png`;
    const dupeAmount = Number( dupe ) + 1;
    dupeImg.alt = `${ dupeAmount }_dupes.png`;
    dupeImg.title = `Needed Copies: ${ dupeAmount }`;
    dupeImg.loading = 'lazy';
    dupeImg.width = 42;
    dupeImg.height = 35;

    picture.append( source, dupeImg );
    pictureCol.append( picture );

    const breakpointComment = document.createElement( 'div' );
    breakpointComment.classList.add( 'col', 'text-start', 'align-content-center' );
    breakpointComment.textContent = comment.replaceAll( '&rarr;', String.fromCharCode( 10230 ) );

    row.append( pictureCol, breakpointComment );
    listContainer.append( row );
    listElement.append( listContainer );
    container.append( listElement );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addListElements( list, dataArray ) {
  if ( dataArray === undefined || dataArray.length === 0 ) {
    const listElement = document.createElement( 'li' );
    listElement.classList.add( 'list-group-item' );
    listElement.textContent = 'Nothing noteworthy!';
    list.appendChild( listElement );
    return;
  }

  for ( const point of dataArray ) {
    const listElement = document.createElement( 'li' );
    listElement.classList.add( 'list-group-item' );
    listElement.textContent = point;
    list.appendChild( listElement );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createPullRecommendation( container, map, prio, reason ) {
  const prioContainer = document.createElement( 'b' );
  prioContainer.classList.add( `text-${ prio }` );
  prioContainer.textContent = map[ prio ];

  container.append( prioContainer );
  container.innerHTML += ` ${ reason }`;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function fillModeRatingTable( costumeCard, modeArray, modeRatings, costumeRatings, costumeName ) {
  for( const mode of modeArray ) {
    const modeContainer = costumeCard.querySelector( `[ data-${ mode } ]` );
    modeContainer.removeAttribute( `data-${ mode }` );
    const rating = costumeRatings?.[ mode ];
    if ( !( rating && typeof rating === 'string' ) ) {
      modeContainer.textContent = String.fromCharCode( 8212 );
      continue;
    }
    const ratingColor = modeRatings[ rating ] || '';
    if ( !ratingColor ) {
      console.error( `Not valid rating! [ ${ costumeName } : ${ mode } = ${ rating } ]` );
      modeContainer.textContent = String.fromCharCode( 8212 );
      continue;
    }

    const row = document.createElement( 'div' );
    row.classList.add( 'row', 'align-items-center' );

    const colorCol = document.createElement( 'div' );
    colorCol.classList.add( 'col-auto', 'pe-0' );
    const colorContainer = document.createElement( 'span' );
    colorContainer.classList.add( 'ratingColorBox', `bg-${ ratingColor }`, 'rounded-1' );
    colorCol.append( colorContainer );

    const ratingCol = document.createElement( 'div' );
    ratingCol.classList.add( 'col', 'px-0' );
    const ratingContainer = document.createElement( 'div' );
    ratingContainer.textContent = rating;
    ratingCol.append( ratingContainer );

    row.append( colorCol, ratingCol );
    modeContainer.append( row );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

async function init() {
  const [ characterData, archiveRecommandedData, utils ] = await Promise.all( [
    fetch( './public/json/char_info.json' ).then( res => res.json() ),
    fetch( './public/json/archive_data.json' ).then( res => res.json() ),
    fetch( './public/json/utils.json' ).then( res => res.json() )
  ] );

  const bannerList = createBannerList( characterData, archiveRecommandedData, utils[ 'damageAttributes' ] );

  createCostumeRecommandationCards( bannerList, utils );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

init();