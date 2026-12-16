import {useState} from 'react'

// GitHub reports icon downloads in Releases. Use ?icons=local to keep the original
// CSS artwork in this browser, ?icons=release to enable the hosted icons again.
function allowReleaseIcons() {
  if (location.origin !== 'https://nastja-igel.github.io' || !location.pathname.startsWith('/tradedraft/')) return false
  const mode = new URLSearchParams(location.search).get('icons')
  try {
    if (mode === 'local' || mode === 'release') localStorage.setItem('td-icons', mode)
    if (localStorage.getItem('td-icons') === 'local') return false
  } catch {
    return false
  }
  return !('globalPrivacyControl' in navigator && navigator.globalPrivacyControl) && navigator.doNotTrack !== '1'
}

const hostedMarks = allowReleaseIcons()
const root = 'https://github.com/nastja-igel/tradedraft/releases/download/ui-icons-v1/'

export function InterfaceMark({stage = 'app-mark'}: {stage?: 'app-mark' | 'study-mark' | 'study-complete'}) {
  const [loaded, setLoaded] = useState('')
  const complete = stage === 'study-complete'
  const size = complete ? 38 : 40
  return (
    <span className={complete ? 'done-mark' : 'app-mark'} aria-hidden="true">
      {loaded !== stage &&
        (complete ? (
          '✓'
        ) : (
          <>
            <i />
            <i />
            <i />
          </>
        ))}
      {hostedMarks && (
        <img
          key={stage}
          alt=""
          width={size}
          height={size}
          hidden={loaded !== stage}
          style={{position: 'absolute', inset: 0, margin: 'auto'}}
          referrerPolicy="no-referrer"
          src={root + stage + '.png'}
          onLoad={() => setLoaded(stage)}
          onError={() => setLoaded('')}
        />
      )}
    </span>
  )
}
