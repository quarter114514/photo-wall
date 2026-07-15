import { useEffect, useState, useRef, useCallback } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
import { supabase } from '../lib/supabaseClient'

// ---------- 自适应比例照片平面 ----------
function PhotoPlane({
                        url,
                        position,
                        setSelectedImage,
                    }: {
    url: string
    position: [number, number, number]
    setSelectedImage: (url: string | null) => void
}) {
    const meshRef = useRef<THREE.Mesh>(null!)
    const [texture, setTexture] = useState<THREE.Texture | null>(null)
    const [aspect, setAspect] = useState(1.5)
    const [hovered, setHovered] = useState(false)

    useEffect(() => {
        const loader = new THREE.TextureLoader()
        loader.crossOrigin = 'anonymous'
        loader.load(
            url,
            (tex) => {
                tex.minFilter = THREE.LinearFilter
                if (tex.image) {
                    setAspect(tex.image.width / tex.image.height)
                }
                setTexture(tex)
            },
            undefined,
            (err) => console.error('纹理加载失败:', url, err)
        )
    }, [url])

    useFrame(() => {
        if (!meshRef.current) return
        const target = hovered ? 1.15 : 1
        meshRef.current.scale.lerp(
            new THREE.Vector3(target, target, 1),
            0.1
        )
    })

    if (!texture) return null

    const baseWidth = 1.5
    const baseHeight = baseWidth / aspect

    return (
        <mesh
            ref={meshRef}
            position={position}
            onPointerOver={() => setHovered(true)}
            onPointerOut={() => setHovered(false)}
            onClick={() => setSelectedImage(url)}
        >
            <planeGeometry args={[baseWidth, baseHeight]} />
            <meshBasicMaterial map={texture} side={THREE.DoubleSide} transparent />
        </mesh>
    )
}

// ---------- 环形组 ----------
function RotatingGroup({
                           photos,
                           setSelectedImage,
                       }: {
    photos: { url: string }[]
    setSelectedImage: (url: string | null) => void
}) {
    const groupRef = useRef<THREE.Group>(null!)

    useFrame((_, delta) => {
        if (groupRef.current) {
            groupRef.current.rotation.y += delta * 0.15
        }
    })

    const radius = 4.5
    const count = photos.length
    if (count === 0) return null

    return (
        <group ref={groupRef}>
            {photos.map((photo, i) => {
                const angle = (i / count) * Math.PI * 2
                const x = Math.sin(angle) * radius
                const z = Math.cos(angle) * radius
                return (
                    <PhotoPlane
                        key={photo.url + i}
                        url={photo.url}
                        position={[x, 0, z]}
                        setSelectedImage={setSelectedImage}
                    />
                )
            })}
        </group>
    )
}

// ---------- 3D 场景 ----------
function Scene({
                   photos,
                   setSelectedImage,
               }: {
    photos: { url: string }[]
    setSelectedImage: (url: string | null) => void
}) {
    return (
        <>
            <color attach="background" args={['#050510']} /> {/* 深色背景替代默认 */}
            <ambientLight intensity={0.6} />
            <pointLight position={[10, 10, 10]} intensity={1} />
            <Stars radius={100} depth={50} count={1000} factor={4} saturation={0} fade speed={1} />
            <RotatingGroup photos={photos} setSelectedImage={setSelectedImage} />
            <OrbitControls
                enablePan={false}
                enableZoom={true}
                autoRotate
                autoRotateSpeed={0.3}
                maxDistance={12}
                minDistance={3}
            />
        </>
    )
}

// ---------- 外层组件 ----------
export default function PhotoWall() {
    const [photos, setPhotos] = useState<{ url: string }[]>([])
    const [loading, setLoading] = useState(true)
    const [selectedImage, setSelectedImage] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    const fetchPhotos = useCallback(async () => {
        try {
            setLoading(true)
            const { data, error: supabaseError } = await supabase
                .from('photos')
                .select('url')
                .order('created_at', { ascending: false })
            if (supabaseError) throw supabaseError
            setPhotos(data || [])
        } catch (e: any) {
            console.error('获取照片失败:', e)
            setError(e.message)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchPhotos()
    }, [fetchPhotos])

    // 加载中状态
    if (loading) {
        return (
            <div style={{
                width: '100vw', height: '100vh',
                background: '#000',
                display: 'flex', justifyContent: 'center', alignItems: 'center',
                color: '#fff', fontSize: '1.2rem',
            }}>
                📷 正在加载照片墙...
            </div>
        )
    }

    // 错误状态
    if (error) {
        return (
            <div style={{
                width: '100vw', height: '100vh',
                background: '#000',
                display: 'flex', justifyContent: 'center', alignItems: 'center',
                color: '#ff6b6b', fontSize: '1rem', flexDirection: 'column',
            }}>
                <p>加载失败: {error}</p>
                <button onClick={() => { setError(null); fetchPhotos(); }}
                        style={{ marginTop: 10, padding: '8px 16px', cursor: 'pointer' }}>
                    重试
                </button>
            </div>
        )
    }

    return (
        <div style={{ width: '100vw', height: '100vh', background: '#000' }}>
            <Canvas
                camera={{ position: [0, 0, 8], fov: 60 }}
                style={{ background: '#050510' }} // 确保 Canvas 背景也是深色
            >
                <Scene photos={photos} setSelectedImage={setSelectedImage} />
            </Canvas>

            {/* 空状态提示（Canvas 中也会显示，但这里额外在 DOM 层加一个浮层） */}
            {photos.length === 0 && (
                <div style={{
                    position: 'absolute', top: '50%', left: '50%',
                    transform: 'translate(-50%, -50%)',
                    color: '#fff', textAlign: 'center',
                    pointerEvents: 'none', zIndex: 5,
                }}>
                    <p style={{ fontSize: '1.5rem', opacity: 0.7 }}>✨ 还没有照片</p>
                    <p style={{ fontSize: '0.9rem', opacity: 0.5 }}>使用下方面板上传第一张照片吧</p>
                </div>
            )}

            {/* 大图预览 */}
            {selectedImage && (
                <div
                    onClick={() => setSelectedImage(null)}
                    style={{
                        position: 'fixed',
                        top: 0, left: 0, width: '100%', height: '100%',
                        background: 'rgba(0,0,0,0.9)',
                        display: 'flex', justifyContent: 'center', alignItems: 'center',
                        zIndex: 1000,
                    }}
                >
                    <img
                        src={selectedImage}
                        alt="preview"
                        style={{ maxWidth: '90%', maxHeight: '90%', objectFit: 'contain' }}
                        onClick={(e) => e.stopPropagation()}
                    />
                </div>
            )}
        </div>
    )
}