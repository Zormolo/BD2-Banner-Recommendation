const bannerTimerEventTarget = new EventTarget();
const DAY_IN_MS = 86400000;
const HOUR_IN_MS = 3600000;
const MIN_IN_MS = 60000;

let timeLeftUpdateInterval = null;

const TEMPORAL_SUPPORTED = "Temporal" in globalThis;


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createTldr( dataArray ) {
  const container = document.querySelector( '[ data-tldr ]' );
  const arrow = String.fromCharCode( 10230 );

  for( let i = 0; i < dataArray.length; ++i ) {
    const step = dataArray[ i ];
    const stepContainer = document.createElement( 'div' );
    stepContainer.classList.add( 'd-flex', 'text-nowrap', 'pe-1', 'align-items-center' );
    stepContainer.setAttribute( 'data-tldr-step', step.id );
    stepContainer.append( step.displayName );
    const picture = document.createElement( 'picture' );
    picture.classList.add( 'px-1' );

    const dupe = step.costumeUpgrade;

    const source = document.createElement( 'source' );
    source.srcset = `./public/images/avif/${ dupe }.avif`;
    source.type = 'image/avif';

    const dupeImg = document.createElement( 'img' );
    dupeImg.src = `./public/images/${ dupe }.png`;
    const dupeAmount = dupe + 1;
    dupeImg.alt = `${ dupeAmount }_dupes.png`;
    dupeImg.title = `Needed Copies: ${ dupeAmount }`;
    dupeImg.loading = 'lazy';
    dupeImg.width = 30;
    dupeImg.height = 25;

    picture.append( source, dupeImg );
    stepContainer.appendChild( picture );

    if ( i < dataArray.length - 1 ) {
      const arrowContainer = document.createElement( 'span' );
      arrowContainer.textContent = arrow;
      stepContainer.append( arrowContainer );
    }

    container.append( stepContainer );
  }
  container.removeAttribute( 'data-tldr' );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function addNotice( notice ) {
  const noticeContainer = document.getElementById( 'noticeContainer' );
  noticeContainer.classList.toggle( 'd-none', !notice.showMessage );
  if( notice.showMessage ) {
    noticeContainer.textContent = notice.message;
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

async function createBannerList( recommendationList, utils ) {
  /** @type { HTMLDivElement } */
  const container = document.getElementById( 'main-container' );

  /** @type { HTMLTemplateElement } */
  const template = document.querySelector( 'template' );
  if ( !template ) {
    throw Error( 'Query could not find template element!' );
  }

  /** @type { HTMLSelectElement } */
  const shortcutContainerSmall = document.querySelector( '[ data-shortcut-container-small ]' );
  shortcutContainerSmall.addEventListener( 'change', ( event ) => {
    document.getElementById( event.target.value ).scrollIntoView( { behavior: "smooth", block: "start", inline: "nearest" } );
  } );
  shortcutContainerSmall.removeAttribute( 'data-shortcut-container-small' );

  /** @type { HTMLSelectElement } */
  const shortcutContainerBig = document.querySelector( '[ data-shortcut-container-big ]' );
  shortcutContainerBig.addEventListener( 'change', ( event ) => {
    document.getElementById( event.target.value ).scrollIntoView( { behavior: "smooth", block: "start", inline: "nearest" } );
  } );
  shortcutContainerBig.removeAttribute( 'data-shortcut-container-big' );

  const tabNames = [ 'basic', 'pac', 'mode' ];

  const costumeRoles = utils[ 'costumeRoles' ];
  const damageAttributes = utils[ 'damageAttributes' ];
  const pullPriorityMap = utils[ 'pullPriority' ];
  const modeArray = [ 'gr', 'fh', 'ln', 'tos', 'mw', 'gc', 'gen' ];
  const modeRatings = utils[ 'modeRatings' ];

  for( const recommandation of recommendationList ) {
    const bannerCard = template.content.cloneNode( true );

    const [ charName, dmgAtt, costumeName, roles, imgId, burst, startDateString, endDateString, breakpoints, pullPriority, pullReason, pros, cons, modes ] = Object.values( recommandation );

    const section = bannerCard.querySelector( '[ data-char-banner-card ]' );
    section.setAttribute( 'id', imgId );
    section.removeAttribute( 'data-char-banner-card' );

    //Tabs
    createTabs( bannerCard, tabNames, imgId );

    //Basic Info
    const costumeImgAvif = bannerCard.querySelector( '[ data-costume-image-avif ]' );
    costumeImgAvif.srcset = `./public/images/avif/costumes/${ imgId }.avif`;
    costumeImgAvif.removeAttribute( 'data-costume-image-avif' );
    /** @type { HTMLImageElement } */
    const costumeImg = bannerCard.querySelector( '[ data-costume-image ]' );
    costumeImg.src = `./public/images/costumes/${ imgId }.png`;
    costumeImg.alt = imgId;
    costumeImg.title = costumeName;
    costumeImg.removeAttribute( 'data-costume-image' );

    const cardTitle = bannerCard.querySelector( '[ data-banner-name ]' );
    const title = document.createElement( 'h1' );
    title.textContent = `${ costumeName } ${ charName }`;
    cardTitle.appendChild( title );
    cardTitle.removeAttribute( 'data-banner-name' );

    const roleLine = bannerCard.querySelector( '[ data-role ]' );
    createRoleBadges( roleLine, costumeRoles, roles );
    roleLine.removeAttribute( 'data-role' );

    const dmgAttribute = damageAttributes[ dmgAtt ];
    const element = dmgAttribute?.element || 'neutral';
    const elementAvif = bannerCard.querySelector( '[ data-element-avif ]' );
    elementAvif.srcset = `./public/images/avif/${ element }.avif`;
    elementAvif.removeAttribute( 'data-element-avif' );
    const elementPng = bannerCard.querySelector( '[ data-element-png ]' );
    elementPng.src = `./public/images/${ element }.png`;
    elementPng.alt = element;
    elementPng.title = element;
    elementPng.removeAttribute( 'data-element-png' );

    const dmgTypeLine = bannerCard.querySelector( '[ data-dmg-type ]' );
    const dmgType = dmgAttribute?.dmgType || 'None';
    const dmgTypeText = document.createTextNode( dmgType );
    dmgTypeLine.appendChild( dmgTypeText );
    dmgTypeLine.classList.add( `text-${ dmgType.toLowerCase() }` );
    dmgTypeLine.removeAttribute( 'data-dmg-type' );

    const burstStatusName = burst? 'burst': 'no_burst';
    const burstStatusAvif = bannerCard.querySelector( '[ data-burst-png ]' );
    burstStatusAvif.srcset = `./public/images/avif/${ burstStatusName }.avif`;
    burstStatusAvif.removeAttribute( 'data-burst-avif' );
    const burstStatusPng = bannerCard.querySelector( '[ data-burst-png ]' );
    burstStatusPng.src = `./public/images/${ burstStatusName }.png`;
    burstStatusPng.alt = burstStatusName;
    burstStatusPng.title = burstStatusName.replace( '_', ' ' );
    burstStatusPng.removeAttribute( 'data-burst-png' );

    const startDate = new Date( Date.parse( startDateString ) );
    let endDate = null;
    if( TEMPORAL_SUPPORTED ) {
      console.log( charName, typeof endDateString )
      endDate = Temporal.PlainDateTime.from( endDateString.replace( 'Z', '' ) ).toZonedDateTime( 'UTC' );
    } else {
      endDate = new Date( Date.parse( endDateString ) );
    }
    const periodeLine = bannerCard.querySelector( '[ data-banner-periode ]' );
    const periodeText = document.createTextNode( getBannerPeriodeLocalTimeString( startDate, endDate ) );
    periodeLine.appendChild( periodeText );
    periodeLine.removeAttribute( 'data-banner-periode' );
    const timeLeftLine = bannerCard.querySelector( '[ data-banner-time-left ]' );
    const [ days, hours, minutes, seconds ] = calcTimeLeftOnBanner( endDate );
    if ( days < 0 || hours < 0 || minutes < 0 || seconds < 0 ) {
      removeTldrContainerElement( imgId );
      continue;
    }
    if ( checkBannerStarted( startDate ) ) {
      timeLeftLine.append( `Banner didn${ String.fromCharCode( 39 ) }t start yet!` ); //39 -> '
    } else {
      const timeLeftContainer = getTimeLeftSpan( [ days, hours, minutes, seconds ] );
      timeLeftLine.append( 'Banner ends in ', timeLeftContainer, ' !' );

      addBannerTimerListener( endDate, imgId, timeLeftContainer );
    }
    timeLeftLine.removeAttribute( 'data-banner-time-left' );

    const breakpointsContainer = bannerCard.querySelector( '[ data-breakpoints ]' );
    if ( breakpoints[ 0 ].length > 0 ) {
      createBreakpoints( breakpointsContainer, breakpoints );
    }
    breakpointsContainer.removeAttribute( 'data-breakpoints' );

    const pullRec = bannerCard.querySelector( '[ data-pull-rec ]' );
    createPullRecommendation( pullRec, pullPriorityMap, pullPriority, pullReason );
    pullRec.removeAttribute( 'data-pull-rec' );

    //Pros and Cons
    const prosContainer = bannerCard.querySelector( '[ data-pros ]' );
    addListElements( prosContainer, pros );
    prosContainer.removeAttribute( 'data-pros' );

    const consContainer = bannerCard.querySelector( '[ data-cons ]' );
    addListElements( consContainer, cons );
    consContainer.removeAttribute( 'data-cons' );

    //Modes
    const bannerCharModeSuggestions = modes;
    fillModeRatingTable( bannerCard, modeArray, modeRatings, bannerCharModeSuggestions, imgId );

    container.appendChild( bannerCard );

    const shortcutOptionSmall = document.createElement( 'option' );
    shortcutOptionSmall.textContent = `${ costumeName } ${ charName }`;
    shortcutOptionSmall.value = imgId;
    shortcutContainerSmall.append( shortcutOptionSmall );

    const shortcutOptionBig = document.createElement( 'option' );
    shortcutOptionBig.textContent = `${ costumeName } ${ charName }`;
    shortcutOptionBig.value = imgId;
    shortcutContainerBig.append( shortcutOptionBig );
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

function addBannerTimerListener( endDate, imgId, timeContainer ) {
  const controller = new AbortController();
  bannerTimerEventTarget.addEventListener( "updateBannerTimer", () => {
    const [ d, h, m, s ] = calcTimeLeftOnBanner( endDate )

    if( d < 0 || h < 0 || m < 0 || s < 0 ) {
    const card = document.querySelector( `section[id=${ imgId }]` );
    card.remove();
    removeTldrContainerElement( imgId )
    controller.abort();
    return;
    }
    timeContainer.textContent = createTimeLeftString( [ d, h, m, s ] );
  }, {
    signal: controller.signal
  } );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function getBannerPeriodeLocalTimeString( start, end ) {
  const endDateLocalString = TEMPORAL_SUPPORTED? end.toPlainDate().toLocaleString(): end.toLocaleDateString() ;
  return `${ start.toLocaleDateString() } ${ String.fromCharCode( 8212 ) } ${ endDateLocalString }`;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function checkBannerStarted( start ) {
  return ( start.getTime() - new Date().getTime() ) > 0;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function getTimeLeftSpan( [ days, hours, minutes, seconds ] ) {
  let textColor = 'text-teal';
  if ( days < 7 ) {
    textColor = 'text-warning';
  }
  if ( days < 3 ) {
    textColor = 'text-danger';
  }

  const timeLeftContainer = document.createElement( 'span' );
  timeLeftContainer.classList.add( textColor );
  timeLeftContainer.textContent = createTimeLeftString( [ days, hours, minutes, seconds ] );

  return timeLeftContainer;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function calcTimeLeftOnBanner( end ) {
  if( TEMPORAL_SUPPORTED ) {
    const dateDiff = Temporal.Now.plainDateTimeISO( 'UTC' ).until( end );
    return [ 
      dateDiff.days,
      dateDiff.hours,
      dateDiff.minutes,
      dateDiff.seconds
    ];
  }

  let dateDiff = end.getTime() - new Date().getTime();

  const daysLeft = Math.trunc( dateDiff / DAY_IN_MS );
  dateDiff %= DAY_IN_MS;

  const hoursLeft = Math.trunc( dateDiff / HOUR_IN_MS );
  dateDiff %= HOUR_IN_MS;

  const minutesLeft = Math.trunc( dateDiff / MIN_IN_MS );
  dateDiff %= MIN_IN_MS;

  const secondsLeft = Math.trunc( dateDiff / 1000 );

  return [ daysLeft, hoursLeft, minutesLeft, secondsLeft ];
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function createTimeLeftString( [ days, hours, minutes, seconds ] ) {
  const daysLeft = days? `${ String( days ).padStart( 2, '0' ) } D : ` : '';
  const hoursLeft = String( hours ).padStart( 2, '0' );
  const minutesLeft = String( minutes ).padStart( 2, '0' );
  const secondsLeft = String( seconds ).padStart( 2, '0' );

  return `${ daysLeft }${ hoursLeft } h : ${ minutesLeft } min : ${ secondsLeft } sec`;
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function removeTldrContainerElement( imgId ) {
  const result = document.querySelectorAll( `[ data-tldr-step=${ imgId } ]` );
  for ( const container of result ) {
    container.remove();
  }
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

function fillModeRatingTable( bannerCard, modeArray, modeRatings, costumeRatings, costumeName ) {
  for( const mode of modeArray ) {
    const modeContainer = bannerCard.querySelector( `[ data-${ mode } ]` );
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
    ratingCol.classList.add( 'col', 'px-0');
    const ratingContainer = document.createElement( 'div' );
    ratingContainer.textContent = rating;
    ratingCol.append( ratingContainer );

    row.append( colorCol, ratingCol );
    modeContainer.append( row );
  }
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

function setupBannerTimerInterval() {
  if( timeLeftUpdateInterval ) {
    return;
  }

  const delay = 1000 - new Date().getMilliseconds();
  setTimeout( () => {

    const event = new CustomEvent( 'updateBannerTimer' );
    bannerTimerEventTarget.dispatchEvent( event );
    timeLeftUpdateInterval = setInterval( () => {
      bannerTimerEventTarget.dispatchEvent( event );
    }, 1000 );

  }, delay );
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

async function init() {
  const [ recommandationData, utils ] = await Promise.all( [
    fetch( './public/json/currentBanner_data.json' ).then( res => res.json() ),
    fetch( './public/json/utils.json' ).then( res => res.json() )
  ] );

  createTldr( recommandationData[ 'tldr' ] );

  addNotice( utils[ 'notice' ] );

  createBannerList( recommandationData[ 'banner' ], utils );

  setupBannerTimerInterval();
}


///////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

init();