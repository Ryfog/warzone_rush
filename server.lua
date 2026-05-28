-- ============================================================
--  Warzone Rush — server.lua
-- ============================================================

local currentPlayer = nil
local leaderboard   = {}
local SAVE_FILE     = 'scores.json'

local function SaveScores()
    SaveResourceFile(GetCurrentResourceName(), SAVE_FILE, json.encode(leaderboard), -1)
end

local function LoadScores()
    local raw = LoadResourceFile(GetCurrentResourceName(), SAVE_FILE)
    if raw and raw ~= '' then
        local ok, decoded = pcall(json.decode, raw)
        if ok and decoded then leaderboard = decoded
            print(('[Warzone Rush] %d score(s) chargé(s)'):format(#leaderboard))
        end
    end
end

AddEventHandler('onResourceStart', function(res)
    if res == GetCurrentResourceName() then LoadScores() end
end)

RegisterServerEvent('warzone_rush:requestPlay')
AddEventHandler('warzone_rush:requestPlay', function()
    local src = source
    if currentPlayer ~= nil then TriggerClientEvent('warzone_rush:denied', src); return end
    currentPlayer = src; TriggerClientEvent('warzone_rush:canPlay', src)
    for _, id in ipairs(GetPlayers()) do
        if tonumber(id) ~= src then TriggerClientEvent('warzone_rush:occupied', tonumber(id)) end
    end
end)

RegisterServerEvent('warzone_rush:stopPlay')
AddEventHandler('warzone_rush:stopPlay', function()
    if source == currentPlayer then currentPlayer = nil; TriggerClientEvent('warzone_rush:available', -1) end
end)

RegisterServerEvent('warzone_rush:submitScore')
AddEventHandler('warzone_rush:submitScore', function(score)
    local src = source; local name = GetPlayerName(src) or 'Inconnu'
    score = math.max(0, math.floor(tonumber(score) or 0))
    table.insert(leaderboard, {name=name, score=score, date=os.date('%d/%m/%Y')})
    table.sort(leaderboard, function(a,b) return a.score > b.score end)
    while #leaderboard > Config.LeaderboardMax do table.remove(leaderboard) end
    SaveScores(); TriggerClientEvent('warzone_rush:updateLeaderboard', -1, leaderboard)
    print(('[Warzone Rush] %s — %d pts'):format(name, score))
end)

RegisterServerEvent('warzone_rush:requestLeaderboard')
AddEventHandler('warzone_rush:requestLeaderboard', function()
    TriggerClientEvent('warzone_rush:updateLeaderboard', source, leaderboard)
end)

AddEventHandler('playerDropped', function()
    if source == currentPlayer then currentPlayer = nil; TriggerClientEvent('warzone_rush:available', -1) end
end)
