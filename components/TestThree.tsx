import { Canvas } from '@react-three/fiber'

export default function TestThree() {
    return (
        <div style={{ width: 400, height: 400, border: '1px solid red' }}>
            <Canvas>
                <mesh>
                    <boxGeometry />
                    <meshStandardMaterial color="orange" />
                </mesh>
                <ambientLight />
            </Canvas>
        </div>
    )
}