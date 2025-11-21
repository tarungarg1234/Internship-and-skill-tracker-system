import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setAuth } from '../api'

export default function Login(){
  const [formData, setFormData] = useState({ email: '', password: '' })
  const nav = useNavigate()

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  async function onSubmit(e){
    e.preventDefault()
    try {
      const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
      const res = await fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      console.log('Login response status:', res.status)
      const data = await res.json()
      console.log('Login response data:', data)
      if (data.error) return alert(data.error)
      if (data.token && data.user) {
        setAuth(data.token, data.user)
        nav('/')
      } else {
        alert('Login successful (no token returned).')
        nav('/')
      }
    } catch (err) {
      console.error('Login error', err)
      alert('Login failed — check console')
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="p-6 rounded-xl bg-white/4">
        <h2 className="text-xl font-bold text-white">Login</h2>

        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <input
            name="email"
            className="w-full p-3 rounded-md bg-slate-800 text-white"
            placeholder="email" value={formData.email} onChange={handleChange} required />
          <input
            name="password"
            type="password"
            className="w-full p-3 rounded-md bg-slate-800 text-white"
            placeholder="password" value={formData.password} onChange={handleChange} required />
          <div className="flex gap-3">
            <button className="px-4 py-2 rounded-md bg-indigo-600 text-white">Login</button>
          </div>
        </form>
      </div>
    </div>
  )
}