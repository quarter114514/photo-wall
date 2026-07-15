
import PhotoWall from '../components/PhotoWall'
import UploadPhoto from '../components/UploadPhoto'
import { useState } from 'react'

export default function Home() {
    const [refreshKey, setRefreshKey] = useState(0)

    return (
        <>
            <PhotoWall key={refreshKey} />
            <UploadPhoto onUploadSuccess={() => setRefreshKey(prev => prev + 1)} />
        </>
    )
}