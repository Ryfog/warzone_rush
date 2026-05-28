-- ============================================================
--  Warzone Rush — client.lua
--  Prop : ch_prop_arcade_mgame2_01a
-- ============================================================

local PROP_HASH  = GetHashKey(Config.PropHash)
local KEY_E      = 38
local propEntity = nil
local isNear     = false
local isOccupied = false
local isPlaying  = false
local arcadeCam  = nil

local function DrawText3D(x,y,z,text)
    local on,sx,sy = World3dToScreen2d(x,y,z)
    if not on then return end
    SetTextScale(0.35,0.35);SetTextFont(4);SetTextProportional(1)
    SetTextColour(255,255,255,215);SetTextEntry('STRING');SetTextCentre(true)
    AddTextComponentString(text);DrawText(sx,sy)
    DrawRect(sx,sy+0.0125,0.015+(#text/370),0.03,0,0,0,75)
end

local function LoadAnim()
    RequestAnimDict(Config.AnimDict)
    local t=0
    while not HasAnimDictLoaded(Config.AnimDict) and t<100 do Citizen.Wait(10);t=t+1 end
end

local function PlayEmote(ped)
    LoadAnim()
    TaskPlayAnim(ped,Config.AnimDict,Config.AnimName,8.0,-8.0,-1,49,0.0,false,false,false)
end

local function StopEmote(ped)
    StopAnimTask(ped,Config.AnimDict,Config.AnimName,3.0)
end

Citizen.CreateThread(function()
    while true do
        Citizen.Wait(500)
        local pCoord=GetEntityCoords(PlayerPedId())
        local h,obj=FindFirstObject();local found=true;propEntity=nil
        while found do
            if DoesEntityExist(obj) and GetEntityModel(obj)==PROP_HASH then
                if #(pCoord-GetEntityCoords(obj))<Config.InteractDist then
                    propEntity=obj;isNear=true;break
                end
            end
            found,obj=FindNextObject(h)
        end
        EndFindObject(h)
        if not propEntity then isNear=false end
    end
end)

Citizen.CreateThread(function()
    while true do
        Citizen.Wait(0)
        if isNear and not isPlaying and propEntity then
            local coord=GetEntityCoords(propEntity)
            DrawMarker(2,coord.x,coord.y,coord.z-1.0,0,0,0,0,0,0,1.2,1.2,0.8,
                255,200,0,90,false,false,2,false,nil,nil,false)
            if isOccupied then
                DrawText3D(coord.x,coord.y,coord.z+1.7,'~r~Borne occupée — patientez...')
            else
                DrawText3D(coord.x,coord.y,coord.z+1.7,'~INPUT_PICKUP~ ~w~Jouer à ~y~Warzone Rush')
                if IsControlJustReleased(0,KEY_E) then TriggerServerEvent('warzone_rush:requestPlay') end
            end
        end
        if not isNear then Citizen.Wait(200) end
    end
end)

local function EnterArcade()
    if isPlaying or not propEntity then return end
    isPlaying=true
    local ped=PlayerPedId()
    PlayEmote(ped);Citizen.Wait(600)
    FreezeEntityPosition(ped,true)
    Citizen.CreateThread(function()
        while isPlaying do Citizen.Wait(0);DisableAllControlActions(0) end
    end)
    local camStart=CreateCam('DEFAULT_SCRIPTED_CAMERA',true)
    local pPos=GetEntityCoords(ped);local pRot=GetEntityRotation(ped,2)
    SetCamCoord(camStart,pPos.x,pPos.y,pPos.z+0.7);SetCamRot(camStart,pRot.x,pRot.y,pRot.z,2);SetCamFov(camStart,75.0)
    RenderScriptCams(true,false,0,true,false)
    local camEnd=CreateCam('DEFAULT_SCRIPTED_CAMERA',false)
    local camPos=GetOffsetFromEntityInWorldCoords(propEntity,0.0,-1.3,1.25)
    local lookAt=GetOffsetFromEntityInWorldCoords(propEntity,0.0,0.4,1.25)
    SetCamCoord(camEnd,camPos.x,camPos.y,camPos.z);PointCamAtCoord(camEnd,lookAt.x,lookAt.y,lookAt.z);SetCamFov(camEnd,22.0)
    SetCamActiveWithInterp(camEnd,camStart,1400,1,1);arcadeCam=camEnd
    Citizen.SetTimeout(1550,function()
        DestroyCam(camStart,false);SetNuiFocus(true,true)
        SendNUIMessage({type='openGame'});TriggerServerEvent('warzone_rush:requestLeaderboard')
    end)
end

local function ExitArcade()
    if not isPlaying then return end
    isPlaying=false;SetNuiFocus(false,false);SendNUIMessage({type='closeGame'})
    RenderScriptCams(false,true,900,true,false)
    Citizen.SetTimeout(950,function()
        if arcadeCam then DestroyCam(arcadeCam,false);arcadeCam=nil end
        local ped=PlayerPedId();StopEmote(ped);FreezeEntityPosition(ped,false);ClearPedTasks(ped)
    end)
    TriggerServerEvent('warzone_rush:stopPlay')
end

RegisterNUICallback('submitScore',function(data,cb) TriggerServerEvent('warzone_rush:submitScore',tonumber(data.score) or 0);cb('ok') end)
RegisterNUICallback('exitGame',function(data,cb) ExitArcade();cb('ok') end)

RegisterNetEvent('warzone_rush:canPlay');    AddEventHandler('warzone_rush:canPlay',    EnterArcade)
RegisterNetEvent('warzone_rush:occupied');   AddEventHandler('warzone_rush:occupied',   function() isOccupied=true  end)
RegisterNetEvent('warzone_rush:available');  AddEventHandler('warzone_rush:available',  function() isOccupied=false end)
RegisterNetEvent('warzone_rush:denied')
AddEventHandler('warzone_rush:denied',function()
    isOccupied=true
    BeginTextCommandThefeedPost('STRING');AddTextComponentSubstringPlayerName('~y~[Warzone Rush]~w~ La borne est occupée.');EndTextCommandThefeedPostTicker(true,true)
end)
RegisterNetEvent('warzone_rush:updateLeaderboard')
AddEventHandler('warzone_rush:updateLeaderboard',function(lb) SendNUIMessage({type='updateLeaderboard',leaderboard=lb}) end)
