import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { setAuth } from '../api' // must exist in api.js

export default function Signup(){
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'student' })
  const nav = useNavigate()

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  async function onSubmit(e){
    e.preventDefault()
    try {
      const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
      const res = await fetch(base + '/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      })
      console.log('Signup response status:', res.status)
      const data = await res.json()
      console.log('Signup response data:', data)
      if (data.error) { alert(data.error); return; }
      if (data.token && data.user) {
        setAuth(data.token, data.user)
        nav('/')
      } else {
        alert('Signup successful — please login')
        nav('/login')
      }
    } catch (err) {
      console.error('Signup error', err)
      alert('Signup failed — check console')
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <div className="p-6 rounded-xl bg-white/4">
        <h2 className="text-xl font-bold text-white mb-2">Create an account</h2>
        <form onSubmit={onSubmit} className="space-y-3">
          <input
            name="name"
            required value={formData.name} onChange={handleChange}
            placeholder="Full name"
            className="w-full p-3 rounded-md bg-slate-800 text-white" />
          <input
            name="email"
            required type="email" value={formData.email} onChange={handleChange}
            placeholder="email@example.com"
            className="w-full p-3 rounded-md bg-slate-800 text-white" />
          <input
            name="password"
            required type="password" value={formData.password} onChange={handleChange}
            placeholder="Choose a password"
            className="w-full p-3 rounded-md bg-slate-800 text-white" />
          <select
            name="role"
            value={formData.role} onChange={handleChange}
            className="w-full p-3 rounded-md bg-slate-800 text-white">
            <option value="student">Student</option>
            <option value="faculty">Faculty</option>
            <option value="company">Company</option>
            <option value="admin">Admin</option>
          </select>

          <div className="flex gap-3">
            <button type="submit" className="px-4 py-2 rounded-md bg-indigo-600 text-white">Sign up</button>
            <button type="button" className="px-4 py-2 rounded-md bg-white/6 text-white" onClick={() => setFormData({ name:'', email:'', password:'', role:'student' })}>Clear</button>
          </div>
        </form>
      </div>
    </div>
  )}
