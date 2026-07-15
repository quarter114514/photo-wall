import { useState, useRef } from 'react'
import { supabase } from '../lib/supabaseClient'

interface UploadPhotoProps {
    onUploadSuccess?: () => void // 上传成功后通知父组件刷新
}

export default function UploadPhoto({ onUploadSuccess }: UploadPhotoProps) {
    const [file, setFile] = useState<File | null>(null)
    const [title, setTitle] = useState('')
    const [uploading, setUploading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [progress, setProgress] = useState(0)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFile = e.target.files?.[0]
        if (selectedFile) {
            setFile(selectedFile)
            setError(null)
            setProgress(0)
        }
    }

    const handleUpload = async () => {
        if (!file) {
            setError('请先选择一张照片')
            return
        }

        setUploading(true)
        setError(null)
        setProgress(0)

        try {
            // 1. 生成唯一文件名（避免覆盖）
            const fileExt = file.name.split('.').pop()
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`
            const filePath = fileName // 直接使用文件名，不创建子目录

            // 2. 上传到 Supabase Storage（带进度模拟，真实进度需用 TUS 协议或 XMLHttpRequest）
            const { error: uploadError } = await supabase.storage
                .from('photos')
                .upload(filePath, file, {
                    cacheControl: '3600',
                    upsert: false,
                })

            if (uploadError) {
                throw uploadError
            }

            // 3. 获取公开访问 URL
            const { data: publicUrlData } = supabase.storage
                .from('photos')
                .getPublicUrl(filePath)

            const publicUrl = publicUrlData.publicUrl

            // 4. 在 photos 表中插入记录
            const { error: insertError } = await supabase
                .from('photos')
                .insert({
                    url: publicUrl,
                    title: title.trim() || file.name, // 默认使用文件名作为标题
                })

            if (insertError) {
                throw insertError
            }

            // 5. 清理状态，通知父组件刷新
            setFile(null)
            setTitle('')
            setProgress(100)
            if (fileInputRef.current) {
                fileInputRef.current.value = ''
            }
            onUploadSuccess?.()

        } catch (err: any) {
            console.error('Upload error:', err)
            setError(err.message || '上传失败，请重试')
        } finally {
            setUploading(false)
            // 模拟进度条完成（实际进度可用 XMLHttpRequest 监听）
            setTimeout(() => setProgress(0), 2000)
        }
    }

    return (
        <div style={{
            position: 'fixed',
            bottom: 20,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(10px)',
            borderRadius: '12px',
            padding: '20px',
            color: '#fff',
            zIndex: 10,
            width: '320px',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '16px', fontWeight: 600 }}>
                📷 上传新照片
            </h3>

            {/* 标题输入 */}
            <input
                type="text"
                placeholder="照片标题（可选）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{
                    width: '100%',
                    padding: '8px 12px',
                    marginBottom: '10px',
                    borderRadius: '6px',
                    border: '1px solid #444',
                    background: 'rgba(255,255,255,0.1)',
                    color: '#fff',
                    outline: 'none',
                    boxSizing: 'border-box',
                }}
            />

            {/* 文件选择 */}
            <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleFileChange}
                style={{
                    width: '100%',
                    padding: '6px',
                    marginBottom: '10px',
                    color: '#ccc',
                    cursor: 'pointer',
                }}
            />

            {/* 进度条 */}
            {uploading && (
                <div style={{
                    width: '100%',
                    height: '4px',
                    background: '#333',
                    borderRadius: '2px',
                    marginBottom: '10px',
                    overflow: 'hidden',
                }}>
                    <div style={{
                        width: `${progress}%`,
                        height: '100%',
                        background: 'linear-gradient(90deg, #00c6ff, #0072ff)',
                        transition: 'width 0.3s ease',
                        borderRadius: '2px',
                    }} />
                </div>
            )}

            {/* 错误提示 */}
            {error && (
                <div style={{
                    color: '#ff6b6b',
                    fontSize: '13px',
                    marginBottom: '10px',
                }}>
                    {error}
                </div>
            )}

            {/* 上传按钮 */}
            <button
                onClick={handleUpload}
                disabled={uploading || !file}
                style={{
                    width: '100%',
                    padding: '10px',
                    background: uploading
                        ? '#555'
                        : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#fff',
                    fontWeight: 600,
                    cursor: uploading || !file ? 'not-allowed' : 'pointer',
                    opacity: uploading || !file ? 0.6 : 1,
                    transition: 'all 0.3s',
                }}
            >
                {uploading ? '上传中...' : '上传照片'}
            </button>
        </div>
    )
}