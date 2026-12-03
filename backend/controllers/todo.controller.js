const { Sequelize } = require('sequelize');

const TodoController = {
  createTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;
      const { text, date } = req.body;

      if (typeof text !== 'string' || text.trim() === '') {
        return res.status(400).json({ message: 'Le texte est requis' });
      }

      const todo = await Todo.create({
        text: text,
        date: date,
        completed: false,
        user_id: req.sub
      });
      return res.status(201).json(todo);
    } catch (error) {
      console.error('ADD TODO: ', error);
      if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeDatabaseError') {
        return res.status(400).json({ message: 'Données invalides' });
      }
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  getAllTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      const todos = await Todo.findAll({
        where: { user_id: req.sub },
        order: [['date', 'ASC']],
        attributes: { exclude: ['user_id'] }
      });
      return res.status(200).json(todos);
    } catch (error) {
      console.error('GET ALL TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  editTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;
      const data = req.body;

      // user_id in the query: a user can only edit his own todos
      const todo = await Todo.findOne({ where: { id: req.params.id, user_id: req.sub } });
      if (!todo) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }

      // Only update the fields that are sent
      if (data.completed !== undefined) todo.completed = Boolean(data.completed);
      if (data.text) todo.text = data.text;
      if (data.date) todo.date = data.date;

      await todo.save();
      return res.status(200).json(todo);
    } catch (error) {
      console.error('UPDATE TODO: ', error);
      if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeDatabaseError') {
        return res.status(400).json({ message: 'Données invalides' });
      }
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  deleteTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      // user_id in the query: a user can only delete his own todos
      const count = await Todo.destroy({ where: { id: req.params.id, user_id: req.sub } });
      if (count === 0) {
        return res.status(404).json({ message: 'Tâche introuvable' });
      }
      return res.status(200).json({ id: req.params.id });
    } catch (error) {
      console.error('DELETE TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  getSearchTodo: async (req, res) => {
    try {
      const { Todo } = req.app.locals.models;

      if (typeof req.query.q !== 'string') {
        return res.status(400).json({ message: 'Paramètre de recherche q requis' });
      }
      // Keep only letters, digits and spaces: removes the MySQL boolean-mode operators (+ - * " ( ) ...)
      const term = req.query.q.replace(/[^\p{L}\p{N} ]/gu, ' ').trim();
      if (term === '') {
        return res.status(400).json({ message: 'Paramètre de recherche q requis' });
      }

      const todos = await Todo.findAll({
        where: [
          { user_id: req.sub },
          // :term is a placeholder: the value is sent separately and never becomes part of the SQL text
          Sequelize.literal('MATCH (text) AGAINST (:term IN BOOLEAN MODE)')
        ],
        replacements: { term: `*${term}*` },
        order: [['date', 'ASC']],
        attributes: { exclude: ['user_id'] }
      });
      return res.status(200).json(todos);
    } catch (error) {
      console.error('SEARCH TODO: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  }
};

module.exports = TodoController;
