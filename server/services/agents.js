const fs = require('fs');
const path = require('path');
const paths = require('../config/paths');

const DATA_FILE = path.join(paths.DATA_DIR, 'agents.json');

function loadAgents() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (err) {
        return { agents: [] };
    }
}

function saveAgents(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function getUserAgents(userId) {
    const data = loadAgents();
    return data.agents.filter(a => a.userId === userId);
}

function addAgent(agent) {
    const data = loadAgents();
    data.agents.push(agent);
    saveAgents(data);
}

function removeAgent(agentId, userId) {
    const data = loadAgents();
    data.agents = data.agents.filter(a => !(a.id === agentId && a.userId === userId));
    saveAgents(data);
}

function getAgentById(agentId, userId) {
    const data = loadAgents();
    return data.agents.find(a => a.id === agentId && a.userId === userId);
}

module.exports = {
    loadAgents,
    saveAgents,
    getUserAgents,
    addAgent,
    removeAgent,
    getAgentById
};
