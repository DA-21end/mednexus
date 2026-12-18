import { Routes, Route, Navigate } from 'react-router-dom'
import Login from '../pages/auth/Login'
import Dashboard from '../pages/dashboard/Dashboard'
import Institutions from '../pages/institutions/Institutions'
import Users from '../pages/users/Users'
import PatientList from '../pages/patients/PatientList'
import PatientForm from '../pages/patients/PatientForm'
import PatientDetail from '../pages/patients/PatientDetail'
import Layout from '../components/Layout'
import ProtectedRoute from '../components/ProtectedRoute'
import { PATIENT_VIEW_ROLES, PATIENT_CREATE_ROLES, PATIENT_EDIT_ROLES } from '../utils/roles'
import Appointments from '../pages/appointments/Appointments'
import { APPOINTMENT_VIEW_ROLES } from '../utils/roles'
import Encounters from '../pages/clinical/Encounters'
import EncounterDetail from '../pages/clinical/EncounterDetail'
import { CLINICAL_VIEW_ROLES } from '../utils/roles'
import LabOrders from '../pages/lab/LabOrders'
import LabTests from '../pages/lab/LabTests'
import { LAB_VIEW_ROLES, LAB_MANAGE_ROLES } from '../utils/roles'
import Prescriptions from '../pages/pharmacy/Prescriptions'
import Stock from '../pages/pharmacy/Stock'
import Medications from '../pages/pharmacy/Medications'
import { PHARMACY_VIEW_ROLES, PHARMACY_STOCK_ROLES } from '../utils/roles'

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />

        <Route
          path="/institutions"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
              <Institutions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'INSTITUTION_ADMIN']}>
              <Users />
            </ProtectedRoute>
          }
        />

        <Route
          path="/patients"
          element={
            <ProtectedRoute allowedRoles={PATIENT_VIEW_ROLES}>
              <PatientList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patients/new"
          element={
            <ProtectedRoute allowedRoles={PATIENT_CREATE_ROLES}>
              <PatientForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patients/:id"
          element={
            <ProtectedRoute allowedRoles={PATIENT_VIEW_ROLES}>
              <PatientDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/patients/:id/edit"
          element={
            <ProtectedRoute allowedRoles={PATIENT_EDIT_ROLES}>
              <PatientForm />
            </ProtectedRoute>
          }
        />
        <Route
        path="/appointments"
        element={
        <ProtectedRoute allowedRoles={APPOINTMENT_VIEW_ROLES}>
          <Appointments />
          </ProtectedRoute>
        }
        />

                <Route
          path="/encounters"
          element={
            <ProtectedRoute allowedRoles={CLINICAL_VIEW_ROLES}>
              <Encounters />
            </ProtectedRoute>
          }
        />
        <Route
          path="/encounters/:id"
          element={
            <ProtectedRoute allowedRoles={CLINICAL_VIEW_ROLES}>
              <EncounterDetail />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lab"
          element={
            <ProtectedRoute allowedRoles={LAB_VIEW_ROLES}>
              <LabOrders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lab/tests"
          element={
            <ProtectedRoute allowedRoles={LAB_MANAGE_ROLES}>
              <LabTests />
            </ProtectedRoute>
          }
        />
                <Route
          path="/pharmacy"
          element={
            <ProtectedRoute allowedRoles={PHARMACY_VIEW_ROLES}>
              <Prescriptions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pharmacy/stock"
          element={
            <ProtectedRoute allowedRoles={PHARMACY_STOCK_ROLES}>
              <Stock />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pharmacy/medications"
          element={
            <ProtectedRoute allowedRoles={PHARMACY_STOCK_ROLES}>
              <Medications />
            </ProtectedRoute>
          }
        />
      </Route>
      
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}